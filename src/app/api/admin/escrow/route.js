import { NextResponse } from "next/server";
import mongoose from "mongoose";
import connectDb from "@/lib/db";
import Quote from "@/models/quote.model";
import EscrowLedger from "@/models/escrowLedger.model";
import QcMediaVault from "@/models/qcMediaVault.model";
import { requireAdmin } from "@/lib/adminAuth";
import { fail, handleError } from "@/lib/apiError";
import { adjustTrust, text } from "@/lib/supplyChain";
import { freezeOrderEscrow, getTranches, isValidSplit, syncEscrow, unfreezeOrderEscrow, writeSchedule } from "@/lib/escrowEngine";

export const dynamic = "force-dynamic";

export async function GET(req) {
  try {
    const denied = await requireAdmin();
    if (denied) return denied;
    const orderId = new URL(req.url).searchParams.get("orderId");
    if (!mongoose.isValidObjectId(orderId)) return fail("Valid order required.");
    await connectDb();
    const [tranches, evidence] = await Promise.all([
      getTranches(orderId),
      QcMediaVault.find({ orderId }).select("-captureNonce -uploadedBy").sort({ serverTimestamp: -1 }).lean(),
    ]);
    return NextResponse.json({ tranches, evidence });
  } catch (error) {
    return handleError(error, "Escrow load");
  }
}

const logEntry = (order, title, note) => ({
  stage: order.currentStage || "order_received", title, note, actor: "admin", internal: true, updatedAt: new Date(),
});

export async function PATCH(req) {
  try {
    const denied = await requireAdmin();
    if (denied) return denied;
    const body = await req.json();
    const { orderId, action } = body;
    if (!mongoose.isValidObjectId(orderId)) return fail("Valid order required.");
    await connectDb();
    const order = await Quote.findById(orderId);
    if (!order) return fail("Order not found.", 404);

    switch (action) {
      case "configure": {
        if (order.poAcceptedAt) return fail("The manufacturer already accepted these terms, so they are locked.", 409);
        const vendorOrderValue = Number(body.vendorOrderValue);
        const totalOrderValue = Number(body.totalOrderValue);
        const slaDays = Math.round(Number(body.slaDays));
        const gst = body.gstRatePct === "" || body.gstRatePct == null ? null : Number(body.gstRatePct);
        const splits = body.escrowTier === "CUSTOM" ? (body.customSplits || []).map(Number) : undefined;
        if (!["SMALL_50_50", "BIG_50_25_25", "CUSTOM"].includes(body.escrowTier)) return fail("Choose a payment plan.");
        if (!(vendorOrderValue > 0)) return fail("Enter the amount payable to the manufacturer.");
        if (!(totalOrderValue > 0)) return fail("Enter the buyer's order value.");
        if (!(slaDays >= 1 && slaDays <= 365)) return fail("Dispatch time must be 1 to 365 days.");
        if (gst !== null && !(gst >= 0 && gst <= 40)) return fail("GST must be between 0 and 40%.");
        if (splits && !isValidSplit(splits)) return fail("The three percentages must add up to 100.");
        if (await EscrowLedger.exists({ orderId, releaseStatus: "RELEASED" })) return fail("A payment was already released on this order.", 409);

        // A new price or GST rate replaces the prices entered for the invoice.
        const repriced = Math.abs(totalOrderValue - order.totalOrderValue) > 0.001 || gst !== (order.gstRatePct ?? null);
        if (repriced && order.invoiceNumber) return fail("The tax invoice is already issued. Cancel it before changing the buyer's price.", 409);
        const draft = repriced && order.invoiceDraft ? { ...order.invoiceDraft, lines: undefined } : order.invoiceDraft;
        const updated = await Quote.findOneAndUpdate(
          { _id: orderId, poAcceptedAt: null },
          { $set: { vendorOrderValue, totalOrderValue, slaDays, gstRatePct: gst, escrowTier: body.escrowTier, customSplits: splits || [], invoiceDraft: draft } },
          { returnDocument: "after", runValidators: true }
        );
        if (!updated) return fail("The manufacturer just accepted this order. Terms are locked.", 409);
        // Nothing is accepted, so anything unlocked by an older version is reset.
        await EscrowLedger.updateMany({ orderId, releaseStatus: "ELIGIBLE" }, { $set: { releaseStatus: "LOCKED", unlockedAt: null } });
        return NextResponse.json({ message: "Terms saved", tranches: await writeSchedule(updated) });
      }

      case "release": {
        const payoutRef = text(body.payoutRef, 60);
        if (payoutRef.length < 6) return fail("Enter the bank reference (UTR) of the payment you made.");
        if (order.disputeFrozen) return fail("This order is frozen by a dispute.", 409);
        // Only an ELIGIBLE tranche can be released, and only once.
        const tranche = await EscrowLedger.findOneAndUpdate(
          { orderId, trancheNumber: Number(body.trancheNumber), releaseStatus: "ELIGIBLE", amount: { $gt: 0 } },
          { $set: { releaseStatus: "RELEASED", releasedAt: new Date(), payoutRef } },
          { returnDocument: "after" }
        );
        if (!tranche) return fail("This payment is not due yet, or was already recorded.", 409);
        await Quote.updateOne({ _id: orderId }, { $push: { stageHistory: logEntry(order, `Payment ${tranche.trancheNumber} recorded as paid`, `Reference ${payoutRef}`) } });
        return NextResponse.json({ message: "Payment recorded", tranches: await getTranches(orderId) });
      }

      case "confirm_pickup": {
        // For couriers that send no scans: the admin records the receipt instead.
        const reason = text(body.reason, 300);
        if (reason.length < 4) return fail("Enter the courier receipt number or who collected the goods.");
        const updated = await Quote.findOneAndUpdate(
          { _id: orderId, currentStage: { $in: ["dispatched", "delivered"] }, poAcceptedAt: { $ne: null }, pickupProofAt: null, disputeFrozen: { $ne: true } },
          { $set: { pickupProofAt: new Date() }, $push: { stageHistory: { ...logEntry(order, "Pickup confirmed by KrisluxECO", reason), transit: true } } },
          { returnDocument: "after" }
        );
        if (!updated) return fail("Pickup is already confirmed, or the order is not dispatched yet.", 409);
        return NextResponse.json({ message: "Pickup confirmed", tranches: await syncEscrow(updated) });
      }

      case "freeze": {
        const reason = text(body.reason, 500);
        if (!reason) return fail("Write the reason for the dispute.");
        const frozen = await Quote.findOneAndUpdate(
          { _id: orderId, disputeFrozen: { $ne: true } },
          { $set: { disputeFrozen: true, disputeReason: reason, disputeOutcome: "" }, $push: { stageHistory: logEntry(order, "Payouts frozen", reason) } }
        );
        if (!frozen) return fail("This order is already frozen.", 409);
        await freezeOrderEscrow(orderId);
        return NextResponse.json({ message: "Payouts frozen", tranches: await getTranches(orderId) });
      }

      case "resolve": {
        const { outcome } = body;
        const reason = text(body.reason, 500);
        if (!["RESUMED", "ACCEPTED", "VENDOR_FAULT"].includes(outcome)) return fail("Choose how to resolve the dispute.");
        if (!reason) return fail("Write a short explanation for the record.");
        if (outcome === "ACCEPTED" && !["dispatched", "delivered"].includes(order.currentStage)) {
          return fail("The delivery can only be accepted after dispatch.", 409);
        }
        const set = { disputeOutcome: outcome };
        if (outcome !== "VENDOR_FAULT") Object.assign(set, { disputeFrozen: false });
        if (outcome === "ACCEPTED") {
          Object.assign(set, {
            buyerVerifiedAt: new Date(), unboxingWaivedReason: reason, dppActivated: true,
            currentStage: "delivered", status: "Delivered", deliveredAt: order.deliveredAt || new Date(),
          });
        }
        const title = {
          RESUMED: "Dispute cleared: order continues",
          ACCEPTED: "Dispute cleared: delivery accepted",
          VENDOR_FAULT: "Dispute closed: remaining payouts cancelled",
        }[outcome];
        const updated = await Quote.findOneAndUpdate(
          { _id: orderId, disputeFrozen: true, disputeOutcome: { $ne: "VENDOR_FAULT" } },
          { $set: set, $push: { stageHistory: logEntry(order, title, reason) } },
          { returnDocument: "after" }
        );
        if (!updated) return fail("There is no open dispute on this order.", 409);
        if (outcome === "VENDOR_FAULT") await adjustTrust(updated.assignedManufacturer, -10);
        else {
          await unfreezeOrderEscrow(orderId);
          await syncEscrow(updated);
        }
        return NextResponse.json({ message: title, tranches: await getTranches(orderId) });
      }

      case "accept_delivery": {
        // For buyers who never complete the unboxing check.
        const reason = text(body.reason, 500);
        if (!reason) return fail("Write why the delivery is accepted without buyer unboxing.");
        const updated = await Quote.findOneAndUpdate(
          { _id: orderId, currentStage: "delivered", buyerVerifiedAt: null, disputeFrozen: { $ne: true } },
          {
            $set: { buyerVerifiedAt: new Date(), unboxingWaivedReason: reason, dppActivated: true },
            $push: { stageHistory: logEntry(order, "Delivery accepted by KrisluxECO without buyer unboxing", reason) },
          },
          { returnDocument: "after" }
        );
        if (!updated) return fail("Only a delivered, unverified order can be accepted.", 409);
        return NextResponse.json({ message: "Delivery accepted", tranches: await syncEscrow(updated) });
      }

      default:
        return fail("Unsupported action.");
    }
  } catch (error) {
    return handleError(error, "Escrow update");
  }
}
