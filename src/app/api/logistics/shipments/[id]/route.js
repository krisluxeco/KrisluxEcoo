import { NextResponse } from "next/server";
import mongoose from "mongoose";
import Quote from "@/models/quote.model";
import { requireApprovedSupplyChainUser } from "@/lib/kycGuard";
import { fail, handleError } from "@/lib/apiError";
import { recordTransit, shipmentView } from "@/lib/supplyChain";

export async function POST(req, { params }) {
  try {
    const { user, error, status, code } = await requireApprovedSupplyChainUser(["3pl"]);
    if (error) return fail(error, status, { code });
    if (user.role === "admin") return fail("Admin preview is read-only.", 403);
    const { id } = await params;
    if (!mongoose.isValidObjectId(id)) return fail("Shipment not found.", 404);
    const order = await Quote.findOne({ _id: id, logisticsOrgId: user._id });
    if (!order) return fail("Shipment not found.", 404);
    const { action, lat, lng, hubName, note } = await req.json();
    if (action === "mark_delivered") return fail("Take the delivery photo to finish the delivery.", 409);
    const updated = await recordTransit({ order, action, lat, lng, hubName, note, source: "3pl_portal", req });
    return NextResponse.json({ message: "Shipment updated.", shipment: shipmentView(updated.toObject(), { fullAddress: true }) });
  } catch (error) {
    return handleError(error, "Logistics update");
  }
}
