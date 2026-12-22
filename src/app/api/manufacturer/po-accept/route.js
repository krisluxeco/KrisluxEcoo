import { NextResponse } from "next/server";
import connectDb from "@/lib/db";
import Quote from "@/models/quote.model";
import { requireManufacturerOrAdmin } from "@/lib/manufacturerAuth";
import { ensureOrderEscrow, unlockTranche } from "@/lib/escrowEngine";

export async function POST(req) {
  try {
    const { user, error, status } = await requireManufacturerOrAdmin();
    if (error) return NextResponse.json({ message: error }, { status });

    const { orderId } = await req.json();
    if (!orderId) return NextResponse.json({ message: "orderId required" }, { status: 400 });

    await connectDb();
    const scope = user.role === "admin" ? { _id: orderId } : { _id: orderId, assignedManufacturer: user._id };
    const order = await Quote.findOne(scope);
    if (!order) return NextResponse.json({ message: "Work order not found" }, { status: 404 });

    const now = new Date();
    if (!order.poAcceptedAt) {
      order.poAcceptedAt = now;
      if (!order.slaDispatchDeadline) {
        order.slaDispatchDeadline = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);
      }
      order.stageHistory.push({
        stage: order.currentStage || "order_received",
        title: `PO ${order.manufacturerPoCode || order.trackingCode} Accepted`,
        note: "Tranche 1 (50% Upfront) unlocked for raw materials; SLA countdown active.",
        actor: "manufacturer",
        updatedAt: now,
      });
      await order.save();
    }

    await ensureOrderEscrow(order);
    const tranche1 = await unlockTranche(order._id, 1, false);

    return NextResponse.json({
      message: "PO accepted and Tranche 1 (50%) unlocked",
      order,
      tranche1,
    });
  } catch (err) {
    console.error("PO accept error:", err);
    return NextResponse.json({ message: "Failed to accept PO" }, { status: 500 });
  }
}
