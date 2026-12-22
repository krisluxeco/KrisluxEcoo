import { NextResponse } from "next/server";
import crypto from "crypto";
import connectDb from "@/lib/db";
import Quote from "@/models/quote.model";
import DriverOtpLink from "@/models/driverOtpLink.model";

export const dynamic = "force-dynamic";

async function resolveDriverLink(rawToken) {
  const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
  const link = await DriverOtpLink.findOne({ tokenHash });
  if (!link) return { error: "Invalid driver link", status: 404 };
  if (link.revoked) return { error: "This shipment link has been revoked", status: 403 };
  if (new Date(link.expiresAt) < new Date()) return { error: "Driver link expired", status: 403 };
  return { link };
}

export async function GET(req, { params }) {
  try {
    const { token } = await params;
    await connectDb();
    const resolved = await resolveDriverLink(token);
    if (resolved.error) {
      return NextResponse.json({ error: resolved.error }, { status: resolved.status });
    }

    // Blind-shipping isolated projection: NO buyer/vendor pricing or private identities
    const order = await Quote.findById(resolved.link.orderId)
      .select("trackingCode buyerOrderCode manufacturerPoCode sealCode currentStage geoEvents carrierDetails customerDetails.address")
      .lean();

    if (!order) return NextResponse.json({ error: "Shipment not found" }, { status: 404 });

    return NextResponse.json({
      driver: {
        name: resolved.link.driverName,
        phone: resolved.link.driverPhone,
        vehicleNumber: resolved.link.vehicleNumber,
        expiresAt: resolved.link.expiresAt,
      },
      shipment: {
        _id: order._id,
        trackingCode: order.trackingCode,
        hubCode: order.buyerOrderCode || order.trackingCode,
        sealCode: order.sealCode,
        currentStage: order.currentStage,
        destinationHub: order.customerDetails?.address || "KrisluxECO Regional Hub",
        geoEvents: order.geoEvents || [],
      },
    });
  } catch (error) {
    console.error("Driver GET error:", error);
    return NextResponse.json({ error: "Failed to load shipment" }, { status: 500 });
  }
}

export async function POST(req, { params }) {
  try {
    const { token } = await params;
    const body = await req.json();
    const { action, lat, lng, hubName, note } = body;

    await connectDb();
    const resolved = await resolveDriverLink(token);
    if (resolved.error) {
      return NextResponse.json({ error: resolved.error }, { status: resolved.status });
    }

    const order = await Quote.findById(resolved.link.orderId);
    if (!order) return NextResponse.json({ error: "Shipment not found" }, { status: 404 });

    const now = new Date();
    resolved.link.lastUsedAt = now;

    order.geoEvents.push({
      lat: Number(lat) || 0,
      lng: Number(lng) || 0,
      hubName: hubName || "Transit Checkpoint",
      status: action === "mark_delivered" ? "DELIVERED_TO_HUB" : "IN_TRANSIT",
      source: "driver_otp",
      timestamp: now,
    });

    if (action === "pickup" && order.currentStage === "packed") {
      order.currentStage = "dispatched";
      order.status = "Shipped";
    }

    order.stageHistory.push({
      stage: order.currentStage,
      title: action === "mark_delivered" ? "Driver Delivery Handover" : `Transit Scan: ${hubName || "En Route"}`,
      note: note || `Driver ${resolved.link.driverName} (${resolved.link.vehicleNumber || "Transit"})`,
      actor: "system",
      updatedAt: now,
    });

    if (action === "mark_delivered") {
      resolved.link.revoked = true;
      resolved.link.revokedReason = "Auto-revoked upon delivery handover";
    }

    await Promise.all([order.save(), resolved.link.save()]);

    return NextResponse.json({
      message:
        action === "mark_delivered"
          ? "Handover recorded and OTP link auto-revoked."
          : "Live GPS transit scan recorded.",
      revoked: resolved.link.revoked,
      geoEvents: order.geoEvents,
    });
  } catch (error) {
    console.error("Driver POST error:", error);
    return NextResponse.json({ error: "Failed to update transit" }, { status: 500 });
  }
}
