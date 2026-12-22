import { NextResponse } from "next/server";
import crypto from "crypto";
import connectDb from "@/lib/db";
import Quote from "@/models/quote.model";
import DriverOtpLink from "@/models/driverOtpLink.model";
import { auth } from "@/auth";

export async function POST(req) {
  try {
    const session = await auth();
    if (!session?.user?.id || !["admin", "manufacturer", "exporter", "trader"].includes(session.user.role)) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }

    const { orderId, driverName, driverPhone, vehicleNumber, expiresInHours = 48 } = await req.json();
    if (!orderId || !driverName || !driverPhone) {
      return NextResponse.json(
        { error: "orderId, driverName, and driverPhone are required" },
        { status: 400 }
      );
    }

    await connectDb();
    const order = await Quote.findById(orderId).select("_id trackingCode assignedManufacturer");
    if (!order) return NextResponse.json({ error: "Order not found" }, { status: 404 });

    const rawToken = crypto.randomBytes(24).toString("hex");
    const tokenHash = crypto.createHash("sha256").update(rawToken).digest("hex");
    const expiresAt = new Date(Date.now() + Math.max(1, Number(expiresInHours)) * 3600 * 1000);

    await DriverOtpLink.create({
      tokenHash,
      orderId: order._id,
      createdBy: session.user.id,
      driverName: driverName.trim(),
      driverPhone: driverPhone.trim(),
      vehicleNumber: (vehicleNumber || "").trim(),
      expiresAt,
    });

    return NextResponse.json(
      {
        message: "Single-shipment expiring driver link generated",
        token: rawToken,
        driverUrl: `/driver/${rawToken}`,
        expiresAt,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Error generating driver OTP link:", error);
    return NextResponse.json({ error: "Failed to generate driver link" }, { status: 500 });
  }
}
