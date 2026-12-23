import { NextResponse } from "next/server";
import crypto from "crypto";
import mongoose from "mongoose";
import Quote from "@/models/quote.model";
import DriverOtpLink from "@/models/driverOtpLink.model";
import { requireApprovedSupplyChainUser } from "@/lib/kycGuard";
import { VENDOR_ROLES } from "@/lib/roles";
import { getSiteUrl } from "@/lib/mailer";
import { fail, handleError } from "@/lib/apiError";
import { text } from "@/lib/supplyChain";

export async function POST(req) {
  try {
    const { user, error, status, code } = await requireApprovedSupplyChainUser([...VENDOR_ROLES, "3pl"]);
    if (error) return fail(error, status, { code });

    const body = await req.json();
    const driverName = text(body.driverName, 80);
    const driverPhone = text(body.driverPhone, 20);
    if (!mongoose.isValidObjectId(body.orderId) || driverName.length < 2) return fail("Enter the driver's name.");
    if (!/^\+?[\d\s-]{10,17}$/.test(driverPhone)) return fail("Enter a valid driver phone number.");

    const own =
      user.role === "admin" ? {} : user.role === "3pl" ? { logisticsOrgId: user._id } : { assignedManufacturer: user._id };
    const order = await Quote.findOne({ _id: body.orderId, ...own }).select("currentStage disputeFrozen");
    if (!order) return fail("Order not found.", 404);
    if (order.disputeFrozen) return fail("This order is under dispute review.", 409);
    if (!["packed", "dispatched"].includes(order.currentStage)) return fail("Create the driver link once the order is packed.", 409);

    // One active link per shipment
    await DriverOtpLink.updateMany({ orderId: order._id, revoked: false }, { $set: { revoked: true, revokedReason: "Replaced by a newer link" } });

    const token = crypto.randomBytes(32).toString("hex");
    const hours = Math.min(168, Math.max(1, Number(body.expiresInHours) || 48));
    const expiresAt = new Date(Date.now() + hours * 3600 * 1000);
    await DriverOtpLink.create({
      tokenHash: crypto.createHash("sha256").update(token).digest("hex"),
      orderId: order._id,
      createdBy: user._id,
      // A workshop could open its own link, so it must not reveal the buyer.
      scope: VENDOR_ROLES.includes(user.role) ? "hub" : "full",
      driverName,
      driverPhone,
      vehicleNumber: text(body.vehicleNumber, 20).toUpperCase(),
      expiresAt,
    });
    return NextResponse.json({ message: "Driver link created", driverUrl: `${getSiteUrl(req)}/driver/${token}`, expiresAt }, { status: 201 });
  } catch (error) {
    return handleError(error, "Driver link");
  }
}
