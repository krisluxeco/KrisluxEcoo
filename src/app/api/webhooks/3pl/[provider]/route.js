import { NextResponse } from "next/server";
import connectDb from "@/lib/db";
import Quote from "@/models/quote.model";

export async function POST(req, { params }) {
  try {
    const { provider } = await params;
    const body = await req.json();
    const trackingCode = body.trackingCode || body.awb || body.orderCode;
    const hubName = body.hubName || body.location || `${provider.toUpperCase()} Hub`;
    const statusText = body.status || "IN_TRANSIT";
    const lat = Number(body.lat) || 0;
    const lng = Number(body.lng) || 0;

    if (!trackingCode) {
      return NextResponse.json({ error: "trackingCode or awb is required" }, { status: 400 });
    }

    await connectDb();
    const order = await Quote.findOne({
      $or: [
        { trackingCode },
        { buyerOrderCode: trackingCode },
        { "carrierDetails.trackingNumber": trackingCode },
      ],
    });

    if (!order) {
      return NextResponse.json({ error: "Order not found for webhook" }, { status: 404 });
    }

    const now = new Date();
    order.geoEvents.push({
      lat,
      lng,
      hubName,
      status: statusText,
      source: `3pl_${provider}`,
      timestamp: now,
    });

    order.stageHistory.push({
      stage: order.currentStage || "dispatched",
      title: `${provider.toUpperCase()} Hub Scan: ${hubName}`,
      note: statusText,
      actor: "system",
      updatedAt: now,
    });

    await order.save();
    return NextResponse.json({ ok: true, trackingCode: order.trackingCode });
  } catch (error) {
    console.error("3PL webhook error:", error);
    return NextResponse.json({ error: "Webhook processing failed" }, { status: 500 });
  }
}
