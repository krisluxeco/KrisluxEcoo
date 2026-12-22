import { NextResponse } from "next/server";
import connectDb from "@/lib/db";
import Quote from "@/models/quote.model";
import EscrowLedger from "@/models/escrowLedger.model";
import { auth } from "@/auth";
import { ensureOrderEscrow, buildTrancheSchedule, freezeOrderEscrow } from "@/lib/escrowEngine";

export const dynamic = "force-dynamic";

export async function GET(req) {
  try {
    const session = await auth();
    if (!session || session.user.role !== "admin") {
      return NextResponse.json({ error: "Admin access required" }, { status: 403 });
    }

    const orderId = new URL(req.url).searchParams.get("orderId");
    await connectDb();

    if (orderId) {
      const order = await Quote.findById(orderId);
      if (!order) return NextResponse.json({ error: "Order not found" }, { status: 404 });
      const tranches = await ensureOrderEscrow(order);
      return NextResponse.json({ order, tranches });
    }

    const tranches = await EscrowLedger.find({})
      .populate("orderId", "trackingCode buyerOrderCode manufacturerPoCode escrowTier totalOrderValue currentStage disputeFrozen")
      .sort({ updatedAt: -1 })
      .limit(100)
      .lean();

    return NextResponse.json({ tranches });
  } catch (error) {
    console.error("Error loading escrow ledger:", error);
    return NextResponse.json({ error: "Failed to load escrow ledger" }, { status: 500 });
  }
}

export async function PATCH(req) {
  try {
    const session = await auth();
    if (!session || session.user.role !== "admin") {
      return NextResponse.json({ error: "Admin access required" }, { status: 403 });
    }

    const body = await req.json();
    const { orderId, action, trancheNumber, payoutRef, escrowTier, totalOrderValue, customSplits, slaDispatchDeadline } = body;

    if (!orderId) {
      return NextResponse.json({ error: "orderId is required" }, { status: 400 });
    }

    await connectDb();
    const order = await Quote.findById(orderId);
    if (!order) return NextResponse.json({ error: "Order not found" }, { status: 404 });

    if (action === "configure") {
      if (escrowTier) order.escrowTier = escrowTier;
      if (totalOrderValue !== undefined) order.totalOrderValue = Number(totalOrderValue) || 0;
      if (slaDispatchDeadline) order.slaDispatchDeadline = new Date(slaDispatchDeadline);
      await order.save();

      await EscrowLedger.deleteMany({ orderId: order._id, releaseStatus: "LOCKED" });
      const schedule = buildTrancheSchedule(order.escrowTier, order.totalOrderValue, customSplits);
      for (const item of schedule) {
        await EscrowLedger.updateOne(
          { orderId: order._id, trancheNumber: item.trancheNumber },
          {
            $setOnInsert: { releaseStatus: "LOCKED" },
            $set: { label: item.label, percentage: item.percentage, amount: item.amount },
          },
          { upsert: true }
        );
      }
      const tranches = await EscrowLedger.find({ orderId: order._id }).sort({ trancheNumber: 1 });
      return NextResponse.json({ message: "Escrow configured", order, tranches });
    }

    if (action === "release" && trancheNumber) {
      const updated = await EscrowLedger.findOneAndUpdate(
        { orderId: order._id, trancheNumber, releaseStatus: { $ne: "FROZEN_DISPUTE" } },
        {
          $set: {
            releaseStatus: "RELEASED",
            releasedAt: new Date(),
            payoutRef: payoutRef || `KLX-PAY-${Date.now().toString().slice(-6)}`,
          },
        },
        { new: true }
      );
      return NextResponse.json({ message: `Tranche ${trancheNumber} released`, tranche: updated });
    }

    if (action === "freeze") {
      order.disputeFrozen = true;
      order.disputeReason = body.reason || "Frozen by KrisluxECO Admin";
      await order.save();
      await freezeOrderEscrow(order._id);
      return NextResponse.json({ message: "Escrow frozen for dispute", order });
    }

    return NextResponse.json({ error: "Unsupported action" }, { status: 400 });
  } catch (error) {
    console.error("Error updating escrow:", error);
    return NextResponse.json({ error: "Failed to update escrow" }, { status: 500 });
  }
}
