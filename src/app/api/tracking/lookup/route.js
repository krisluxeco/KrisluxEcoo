import { NextResponse } from "next/server";
import connectDb from "@/lib/db";
import Quote from "@/models/quote.model";
import { fail, handleError } from "@/lib/apiError";

export const dynamic = "force-dynamic";

// Light per-instance limit to slow down guessing.
const WINDOW_MS = 60 * 1000;
const MAX_REQUESTS = 10;
const hits = new Map();
const rateLimited = (ip) => {
  const now = Date.now();
  for (const [k, v] of hits) if (now - v.start > WINDOW_MS) hits.delete(k);
  const entry = hits.get(ip) || { start: now, count: 0 };
  entry.count += 1;
  hits.set(ip, entry);
  return entry.count > MAX_REQUESTS;
};

// Last 10 digits, so "+91 98765 43210", "098765 43210" and "9876543210" are the same number.
const phoneKey = (v) => String(v || "").replace(/\D/g, "").slice(-10);

// POST { code, phone }: returns the tracking ID when both belong to the same order.
export async function POST(req) {
  try {
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
    if (rateLimited(ip)) return fail("Too many tries. Please wait a minute and try again.", 429);

    const body = await req.json();
    const code = String(body?.code || "").replace(/\s/g, "").toUpperCase();
    const phone = phoneKey(body?.phone);
    // The tracking ID (KLX-7QH4M2XA) or the order number (KLX-ORD-2026-XXXXXX).
    const isOrderNo = /^KLX-ORD-\d{4}-[A-Z0-9]{4,10}$/.test(code);
    if (!isOrderNo && !/^KLX-[A-Z0-9]{4,12}$/.test(code)) return fail("Enter the ID from your order, for example KLX-7QH4M2XA.");
    if (phone.length < 7) return fail("Enter the phone number you used for the order.");

    await connectDb();
    const order = await Quote.findOne(isOrderNo ? { buyerOrderCode: code } : { trackingCode: code }).select("trackingCode customerDetails.phone").lean();
    // One message for both cases, so nobody can find out which IDs exist.
    if (!order || phoneKey(order.customerDetails?.phone) !== phone) return fail("We could not find an order with this ID and phone number. Please check both.", 404);
    return NextResponse.json({ trackingCode: order.trackingCode });
  } catch (error) {
    return handleError(error, "Tracking lookup");
  }
}
