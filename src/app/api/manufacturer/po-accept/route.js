import { NextResponse } from "next/server";
import mongoose from "mongoose";
import Quote from "@/models/quote.model";
import { requireManufacturerOrAdmin } from "@/lib/manufacturerAuth";
import { syncEscrow, writeSchedule } from "@/lib/escrowEngine";
import { fail, handleError } from "@/lib/apiError";
import { briefPending } from "@/lib/orderRules";
import { notifyAdmin, vendorView } from "@/lib/supplyChain";

export async function POST(req) {
  try {
    const { user, error, status, code } = await requireManufacturerOrAdmin();
    if (error) return fail(error, status, { code });
    if (user.role === "admin") return fail("Only the assigned workshop can accept a purchase order.", 403);

    const { orderId } = await req.json();
    if (!mongoose.isValidObjectId(orderId)) return fail("Valid order required.");

    const order = await Quote.findOne({ _id: orderId, assignedManufacturer: user._id, status: { $ne: "Rejected" } });
    if (!order) return fail("Work order not found.", 404);
    if (order.poAcceptedAt) return fail("You already accepted this order.", 409);
    if (!(order.vendorOrderValue > 0)) return fail("KrisluxECO has not finalised the payment terms yet.", 409);
    if (briefPending(order)) return fail("KrisluxECO is still preparing the requirements for this order.", 409);
    if (["dispatched", "delivered"].includes(order.currentStage)) return fail("This order has already been dispatched.", 409);

    const now = new Date();
    const accepted = await Quote.findOneAndUpdate(
      // Matching the value guards against terms changing between view and accept.
      { _id: orderId, assignedManufacturer: user._id, poAcceptedAt: null, vendorOrderValue: order.vendorOrderValue },
      {
        $set: { poAcceptedAt: now, slaDispatchDeadline: new Date(now.getTime() + (order.slaDays || 14) * 86400000) },
        $push: {
          stageHistory: {
            stage: order.currentStage || "order_received", title: "Purchase order accepted", note: "", actor: "manufacturer", internal: true, updatedAt: now,
          },
        },
      },
      { returnDocument: "after" }
    );
    if (!accepted) return fail("This order just changed. Please refresh and check the terms.", 409);

    await writeSchedule(accepted);
    const tranches = await syncEscrow(accepted);
    await notifyAdmin(`PO accepted: ${accepted.manufacturerPoCode}`, "The first payment to the workshop is now due.", `/admin/production?view=payout_due&order=${accepted._id}`, req);
    return NextResponse.json({ success: true, message: "Order accepted. Your first payment is now due.", order: vendorView(accepted.toObject(), tranches) });
  } catch (err) {
    return handleError(err, "PO accept");
  }
}
