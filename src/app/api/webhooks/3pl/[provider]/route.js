import { NextResponse } from "next/server";
import crypto from "crypto";
import connectDb from "@/lib/db";
import Quote from "@/models/quote.model";
import { fail, handleError } from "@/lib/apiError";
import { isDeliveryProblem } from "@/lib/couriers";
import { RuleError, recordDeliveryIssue, recordTransit, text } from "@/lib/supplyChain";

// Set one secret per courier, e.g. WEBHOOK_SECRET_DELHIVERY. Configure the courier
// to send it as `x-api-key` (Shiprocket's default) or `x-webhook-secret`.
// A courier without a configured secret is refused.
const PROVIDERS = {
  safexpress: "Safexpress",
  shiprocket: "Shiprocket",
  delhivery: "Delhivery",
  dhl: "DHL Express",
};

const same = (a, b) => {
  const h = (v) => crypto.createHash("sha256").update(String(v)).digest();
  return crypto.timingSafeEqual(h(a), h(b));
};

/** Maps each courier's payload to { awb, status, place, lat, lng }. */
const normalise = (provider, b) => {
  if (provider === "delhivery" && b.Shipment) {
    const s = b.Shipment;
    // Delhivery marks the return journey by type; its status can still read "In Transit".
    const back = s.Status?.StatusType === "RT" ? "RTO " : "";
    return { awb: s.AWB, status: `${back}${s.Status?.Status || ""}`, place: s.Status?.StatusLocation };
  }
  if (provider === "shiprocket") {
    const scans = Array.isArray(b.scans) ? b.scans : [];
    return { awb: b.awb, status: b.current_status || b.shipment_status, place: scans[scans.length - 1]?.location };
  }
  if (provider === "dhl" && Array.isArray(b.shipments)) {
    const s = b.shipments[0] || {};
    return { awb: s.id, status: s.status?.statusCode || s.status?.status, place: s.status?.location?.address?.addressLocality };
  }
  return { awb: b.awb || b.trackingNumber, status: b.status, place: b.location || b.hubName, lat: b.lat, lng: b.lng };
};

export async function POST(req, { params }) {
  try {
    const { provider } = await params;
    if (!Object.hasOwn(PROVIDERS, provider)) return fail("Unknown courier.", 404);
    const secret = process.env[`WEBHOOK_SECRET_${provider.toUpperCase()}`];
    if (!secret) return fail("This courier webhook is not configured.", 503);
    if (!same(req.headers.get("x-api-key") || req.headers.get("x-webhook-secret") || "", secret)) return fail("Unauthorized", 401);

    const n = normalise(provider, await req.json());
    const awb = text(String(n.awb ?? ""), 100);
    if (!awb) return fail("Tracking number missing.");

    await connectDb();
    const order = await Quote.findOne({ "carrierDetails.trackingNumber": awb, "carrierDetails.carrierName": new RegExp(`^${PROVIDERS[provider]}$`, "i") });
    if (!order) return fail("No shipment with this tracking number.", 404);

    const status = text(String(n.status ?? ""), 80);
    const problem = isDeliveryProblem(status);
    const delivered = !problem && /^delivered$/i.test(status);
    const place = text(String(n.place ?? ""), 80) || PROVIDERS[provider];

    if (problem) return NextResponse.json({ ok: true, issue: await recordDeliveryIssue({ order, status, place, req }) });

    // Couriers resend events: ignore a repeat of the last scan.
    const last = order.geoEvents[order.geoEvents.length - 1];
    if (!delivered && last?.hubName === place && last?.source === `3pl_${provider}`) return NextResponse.json({ ok: true, duplicate: true });

    try {
      await recordTransit({
        order, action: delivered ? "mark_delivered" : "transit", lat: n.lat, lng: n.lng, hubName: place, note: status, source: `3pl_${provider}`, proof: { method: "courier", note: PROVIDERS[provider] }, req,
      });
    } catch (err) {
      // Out-of-order events are normal. Acknowledge them so the courier stops retrying.
      if (err instanceof RuleError) return NextResponse.json({ ok: true, ignored: err.message });
      throw err;
    }
    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleError(error, "3PL webhook");
  }
}
