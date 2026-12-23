import { NextResponse } from "next/server";
import { fail, handleError } from "@/lib/apiError";
import { resolveDriverLink } from "@/lib/driverLink";
import { recordTransit, shipmentView } from "@/lib/supplyChain";

export const dynamic = "force-dynamic";

export async function GET(req, { params }) {
  try {
    const { link, order, error, status } = await resolveDriverLink((await params).token);
    if (error) return fail(error, status);
    return NextResponse.json({
      driver: { name: link.driverName, vehicleNumber: link.vehicleNumber, expiresAt: link.expiresAt },
      shipment: shipmentView(order.toObject(), { fullAddress: link.scope === "full" }),
    });
  } catch (error) {
    return handleError(error, "Driver load");
  }
}

export async function POST(req, { params }) {
  try {
    const { link, order, error, status } = await resolveDriverLink((await params).token);
    if (error) return fail(error, status);
    const { action, lat, lng, hubName, note } = await req.json();
    // A workshop-made link only reaches the KrisluxECO hub, so it cannot close the delivery.
    if (action === "mark_delivered" && link.scope !== "full") {
      return fail("Final delivery is confirmed by KrisluxECO. Record a location scan when you reach the hub.", 403);
    }
    const updated = await recordTransit({ order, action, lat, lng, hubName, note, source: "driver_link", req });
    link.lastUsedAt = new Date();
    await link.save();
    return NextResponse.json({
      message: { pickup: "Pickup confirmed.", transit: "Location sent.", mark_delivered: "Delivery recorded. Thank you!" }[action],
      closed: action === "mark_delivered",
      shipment: shipmentView(updated.toObject(), { fullAddress: link.scope === "full" }),
    });
  } catch (error) {
    return handleError(error, "Driver update");
  }
}
