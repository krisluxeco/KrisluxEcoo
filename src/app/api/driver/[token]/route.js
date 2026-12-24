import { NextResponse } from "next/server";
import { fail, handleError } from "@/lib/apiError";
import { resolveDriverLink } from "@/lib/driverLink";
import { getCompany } from "@/lib/company";
import { HUB_NAME, notifyAdmin, recordTransit, shipmentView } from "@/lib/supplyChain";

export const dynamic = "force-dynamic";

export async function GET(req, { params }) {
  try {
    const { link, order, error, status } = await resolveDriverLink((await params).token);
    if (error) return fail(error, status);
    const company = await getCompany();
    return NextResponse.json({
      helpPhone: company.phone || "+91 8893460358",
      driver: { name: link.driverName, vehicleNumber: link.vehicleNumber, expiresAt: link.expiresAt },
      shipment: shipmentView(order.toObject(), { fullAddress: link.scope === "full", hubAddress: company.hubAddress }),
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
    if (action === "mark_delivered") return fail("Take the delivery photo to finish the delivery.", 409);
    // The end of a workshop driver's trip. KrisluxECO then arranges the delivery to the buyer.
    const atHub = action === "reached_hub";
    if (atHub && link.scope === "full") return fail("This shipment goes to the customer, not the hub.");
    if (atHub && order.geoEvents?.some((e) => e.hubName === HUB_NAME)) return fail("You already recorded that you reached the hub.", 409);
    const updated = await recordTransit({ order, action: atHub ? "transit" : action, lat, lng, hubName: atHub ? HUB_NAME : hubName, note, source: "driver_link", req });
    if (atHub) {
      await notifyAdmin(`Cartons at the hub: ${order.trackingCode}`, `${link.driverName} has brought the cartons to the hub. Now arrange the delivery to the customer.`, `/admin/production?view=all&order=${order._id}`, req);
    }
    link.lastUsedAt = new Date();
    await link.save();
    return NextResponse.json({
      message: { pickup: "Pickup confirmed.", transit: "Location sent.", reached_hub: "Thank you. KrisluxECO knows the cartons are at the hub." }[action],
      shipment: shipmentView(updated.toObject(), { fullAddress: link.scope === "full", hubAddress: (await getCompany()).hubAddress }),
    });
  } catch (error) {
    return handleError(error, "Driver update");
  }
}
