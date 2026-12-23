import crypto from "crypto";
import connectDb from "@/lib/db";
import DriverOtpLink from "@/models/driverOtpLink.model";
import Quote from "@/models/quote.model";

/** Resolves a driver token to its link and order, or { error, status }. */
export async function resolveDriverLink(token) {
  if (!/^[a-f0-9]{48,64}$/.test(String(token))) return { error: "This link is not valid.", status: 404 };
  await connectDb();
  const link = await DriverOtpLink.findOne({ tokenHash: crypto.createHash("sha256").update(token).digest("hex") });
  if (!link) return { error: "This link is not valid.", status: 404 };
  if (link.revoked) return { error: link.revokedReason === "Shipment delivered" ? "Delivery is complete. This link is closed." : "This link has been closed. Ask for a new one.", status: 403 };
  if (link.expiresAt < new Date()) return { error: "This link has expired. Ask for a new one.", status: 403 };
  const order = await Quote.findById(link.orderId);
  if (!order) return { error: "Shipment not found.", status: 404 };
  return { link, order };
}
