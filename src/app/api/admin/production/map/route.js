import { NextResponse } from "next/server";
import connectDb from "@/lib/db";
import Quote from "@/models/quote.model";
import { requireAdmin } from "@/lib/adminAuth";
import { handleError } from "@/lib/apiError";

export const dynamic = "force-dynamic";

// Every shipment now on the road, with its last known position.
export async function GET() {
  try {
    const denied = await requireAdmin();
    if (denied) return denied;
    await connectDb();
    const orders = await Quote.find({ currentStage: "dispatched", status: { $ne: "Rejected" } })
      .select("trackingCode customerDetails.companyName customerDetails.contactPerson items.productName items.quantity carrierDetails geoEvents pickedUpAt disputeFrozen")
      .sort({ pickedUpAt: -1 })
      .limit(500)
      .lean();
    return NextResponse.json({
      shipments: orders.map((o) => {
        const events = o.geoEvents || [];
        const located = [...events].reverse().find((e) => Number.isFinite(e.lat) && Number.isFinite(e.lng));
        const last = events[events.length - 1];
        return {
          _id: o._id,
          trackingCode: o.trackingCode,
          buyer: o.customerDetails?.companyName || o.customerDetails?.contactPerson || "",
          product: o.items?.[0]?.productName || "",
          courier: o.carrierDetails?.carrierName || "",
          sentAt: o.pickedUpAt || o.carrierDetails?.dispatchDate || null,
          problem: !!o.disputeFrozen,
          last: last ? { hubName: last.hubName, lat: last.lat, lng: last.lng, timestamp: last.timestamp } : null,
          position: located ? { lat: located.lat, lng: located.lng, hubName: located.hubName, timestamp: located.timestamp } : null,
        };
      }),
    });
  } catch (error) {
    return handleError(error, "Shipment map");
  }
}
