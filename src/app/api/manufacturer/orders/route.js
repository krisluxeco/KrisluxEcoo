import { NextResponse } from "next/server";
import mongoose from "mongoose";
import Quote from "@/models/quote.model";
import EscrowLedger from "@/models/escrowLedger.model";
import { requireManufacturerOrAdmin } from "@/lib/manufacturerAuth";
import { getTranches } from "@/lib/escrowEngine";
import { fail, handleError } from "@/lib/apiError";
import { checkPhotos } from "@/lib/progressPhotos";
import { ticketValid } from "@/lib/photoTicket";
import { assertStageMove, notifyCustomer, stageMatch, text, vendorView } from "@/lib/supplyChain";
import { STAGE_INFO, MANUFACTURER_LAST_STAGE, NOTIFY_STAGES, nextStage, stageIndex, statusForStage } from "@/lib/trackingStages";

const scopeFor = (user) => (user.role === "admin" ? { assignedManufacturer: { $ne: null } } : { assignedManufacturer: user._id });

export async function GET() {
  try {
    const { user, error, status, code } = await requireManufacturerOrAdmin();
    if (error) return fail(error, status, { code });

    const orders = await Quote.find({ ...scopeFor(user), status: { $ne: "Rejected" } }).sort({ updatedAt: -1 }).limit(500).lean();
    await Quote.ensureOrderCodes(orders);
    const ledger = await EscrowLedger.find({ orderId: { $in: orders.map((o) => o._id) } }).sort({ trancheNumber: 1 }).lean();
    const byOrder = {};
    for (const t of ledger) (byOrder[t.orderId] ||= []).push(t);

    return NextResponse.json({
      success: true,
      // vendorView is an allow-list: no customer identity, buyer price or tracking code.
      orders: orders.map((o) => vendorView(o, byOrder[o._id])),
      workshop: { ...(user.workshopDetails?.toObject?.() || user.workshopDetails), workshopName: user.companyName || user.workshopDetails?.workshopName || "" },
      code: user.maskedCode || "",
      trustScore: user.trustScore ?? 100,
      supervisor: `${user.firstName || ""} ${user.lastName || ""}`.trim(),
      isAdminPreview: user.role === "admin",
    });
  } catch (err) {
    return handleError(err, "Manufacturer orders");
  }
}

// PATCH: advance an order exactly one stage forward (up to "packed").
// Every step needs at least one progress photo, uploaded first through /api/manufacturer/photos.
export async function PATCH(req) {
  try {
    const { user, error, status, code } = await requireManufacturerOrAdmin();
    if (error) return fail(error, status, { code });
    if (user.role === "admin") return fail("Admin preview is read-only. Use Running Orders.", 403);

    const { quoteId, stage: toStage, note, photos: list } = await req.json();
    if (!mongoose.isValidObjectId(quoteId) || typeof toStage !== "string") return fail("Order and target stage are required.");

    const order = await Quote.findOne({ _id: quoteId, ...scopeFor(user) });
    if (!order) return fail("Work order not found.", 404);
    if (order.status === "Rejected") return fail("This order has been cancelled.");

    const current = order.currentStage || "order_received";
    if (toStage !== nextStage(current)) {
      return fail("Stages must be completed in order. Please refresh, this order may have been updated.", 409);
    }
    if (stageIndex(toStage) > stageIndex(MANUFACTURER_LAST_STAGE)) return fail("Dispatch and delivery are handled by the KrisluxECO team.", 403);
    assertStageMove(order, toStage);
    if (order.disputeFrozen) return fail("This order is under review. Please wait for KrisluxECO.", 409);
    // Legacy orders skip the gates above, but new work always starts with acceptance.
    if (!order.poAcceptedAt && current === "order_received") return fail("Accept the purchase order first.", 409);

    const { error: photoError, photos } = checkPhotos(list, order.items, (p) => ticketValid(order._id, p.url, p.ticket));
    if (photoError) return fail(photoError);

    // Conditional on the stage we validated, so two people cannot advance it twice.
    const updated = await Quote.findOneAndUpdate(
      { _id: quoteId, ...scopeFor(user), currentStage: stageMatch(current) },
      {
        $set: { currentStage: toStage, status: statusForStage(toStage) },
        $push: {
          stageHistory: {
            stage: toStage, title: STAGE_INFO[toStage].title, note: text(note, 500), photoUrl: photos[0].url, photos, actor: "manufacturer", updatedAt: new Date(),
          },
        },
      },
      { returnDocument: "after" }
    );
    if (!updated) return fail("This order was just updated by someone else. Please refresh.", 409);
    if (NOTIFY_STAGES.includes(toStage)) await notifyCustomer(updated, toStage, req);

    return NextResponse.json({ success: true, order: vendorView(updated.toObject(), await getTranches(updated._id)) });
  } catch (err) {
    return handleError(err, "Manufacturer stage update");
  }
}
