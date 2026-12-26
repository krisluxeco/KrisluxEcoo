import { v2 as cloudinary } from "cloudinary";
import EscrowLedger from "@/models/escrowLedger.model";
import QcMediaVault from "@/models/qcMediaVault.model";
import Quote from "@/models/quote.model";
import { orderDocuments } from "@/lib/orderRules";
import { entryPhotos } from "@/lib/progressPhotos";
import { RuleError } from "@/lib/supplyChain";
import { historyTitle } from "@/lib/trackingStages";
import "@/lib/mediaStore"; // sets the storage keys

// Completed orders: the admin downloads everything as a ZIP, then may delete the photos and videos.
// The order, its payments, history and invoices always stay.

/** Delivered, accepted by the buyer (orders from before that step existed are exempt) and not in dispute. */
export const COMPLETED = {
  currentStage: "delivered",
  status: { $ne: "Rejected" },
  disputeFrozen: { $ne: true },
  $or: [{ buyerVerifiedAt: { $ne: null } }, { poAcceptedAt: null }],
};
export const unpaidOrders = async (ids) =>
  new Set((await EscrowLedger.distinct("orderId", { orderId: { $in: ids }, percentage: { $gt: 0 }, releaseStatus: { $ne: "RELEASED" } })).map(String));

/** Only files our own server stored for orders. Anything else is never deleted. */
export const OWN_FILE = /^https:\/\/res\.cloudinary\.com\/[^/]+\/(image|video)\/upload\/(?:v\d+\/)?(krisluxeco\/(?:progress|qc-vault)\/[0-9a-f-]{36})\.\w+$/;

const slug = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "file";
const ext = (url) => (/\.(\w{2,5})(?:\?|$)/.exec(url)?.[1] || "jpg").toLowerCase();
const CHECKPOINT = { PRE_DISPATCH_QC: "quality-check", "3PL_HANDOVER": "handover", DELIVERY_PROOF: "delivery", BUYER_UNBOXING: "buyer-unboxing" };

/** Every photo and video of the order as { path, url }. */
export function archiveFiles(order, evidence) {
  const files = [];
  (order.stageHistory || []).forEach((h, i) => {
    const step = `${String(i + 1).padStart(2, "0")}-${slug(historyTitle(h.title))}`;
    entryPhotos(h).forEach((p, n) => files.push({ path: `photos/${step}/${n + 1}-${slug(p.name || "photo")}.${ext(p.url)}`, url: p.url }));
    (h.removedPhotos || []).forEach((p, n) => files.push({ path: `photos/${step}/replaced/${n + 1}.${ext(p.url)}`, url: p.url }));
  });
  evidence.filter((m) => m.storageUrl).forEach((m, i) =>
    files.push({ path: `quality-and-delivery/${i + 1}-${CHECKPOINT[m.checkpointStage]}.${ext(m.storageUrl)}`, url: m.storageUrl })
  );
  return files;
}

export async function completedOrder(id) {
  const order = await Quote.findOne({ _id: id, ...COMPLETED }).lean();
  if (!order) throw new RuleError("This order is not completed yet.", 409);
  if ((await unpaidOrders([order._id])).size) throw new RuleError("A payment for this order is still open.", 409);
  const evidence = await QcMediaVault.find({ orderId: order._id }).sort({ serverTimestamp: 1 }).lean();
  return { order, evidence, files: archiveFiles(order, evidence) };
}

const when = (d) => (d ? new Date(d).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" }) : "-");

/** A plain text summary, readable without any software. */
export function archiveSummary(order, tranches) {
  const c = order.customerDetails || {};
  const inr = (n) => `Rs ${(n || 0).toLocaleString("en-IN")}`;
  return [
    `ORDER ${order.buyerOrderCode}`,
    `Tracking code: ${order.trackingCode}`,
    `Manufacturer PO: ${order.manufacturerPoCode}`,
    `Invoice number: ${order.invoiceNumber || "-"}`,
    `Order value: ${inr(order.totalOrderValue)}`,
    `Ordered: ${when(order.createdAt)}`,
    `Delivered: ${when(order.deliveredAt)}`,
    `Checked by buyer: ${when(order.buyerVerifiedAt)}`,
    "",
    "CUSTOMER",
    ...[c.companyName, c.contactPerson, c.email, c.phone, c.address, c.gstNumber && `GSTIN ${c.gstNumber}`].filter(Boolean),
    "",
    "PRODUCTS",
    ...order.items.map((i) => `${i.quantity} x ${[i.productName, i.material, i.dimensions].filter(Boolean).join(", ")}`),
    ...(order.additionalInfo ? ["", "CUSTOMER NOTES", order.additionalInfo] : []),
    ...(order.customizationFileUrl ? ["", `Customer's design file: ${order.customizationFileUrl}`] : []),
    "",
    "PAYMENTS TO MANUFACTURER",
    ...(tranches.length ? tranches.filter((t) => t.percentage > 0).map((t) => `${inr(t.amount)} (${t.percentage}%), paid ${when(t.releasedAt)}, reference ${t.payoutRef || "-"}`) : ["-"]),
    "",
    "HISTORY",
    ...(order.stageHistory || []).map((h) => `${when(h.updatedAt)}  ${historyTitle(h.title)}${h.note ? `: ${h.note}` : ""}`),
  ].join("\r\n");
}

export const archiveDocuments = (order) => orderDocuments(order).map(([type, label]) => ({ type, path: `documents/${slug(label)}.${type === "eway_bill" ? "json" : "pdf"}` }));

/** Deletes the order's own photos and videos from storage, then removes their links. Returns how many. */
export async function deleteFiles({ order, files }) {
  const byType = { image: [], video: [] };
  for (const { url } of files) {
    const m = OWN_FILE.exec(url);
    if (m) byType[m[1]].push(m[2]);
  }
  for (const [type, ids] of Object.entries(byType)) {
    for (let i = 0; i < ids.length; i += 100) {
      const batch = ids.slice(i, i + 100);
      const { deleted = {} } = await cloudinary.api.delete_resources(batch, { resource_type: type, type: "upload", invalidate: true });
      // "not_found" is fine: an earlier attempt already removed it.
      if (batch.some((id) => !["deleted", "not_found"].includes(deleted[id]))) throw new RuleError("Some files could not be deleted. Please try again.", 502);
    }
  }
  const removed = byType.image.length + byType.video.length;
  // The records stay (time, place, weight, seal and file hash). Only the links go.
  await QcMediaVault.updateMany({ orderId: order._id, storageUrl: OWN_FILE }, { $set: { storageUrl: "" } });
  await Quote.updateOne(
    { _id: order._id },
    {
      $set: {
        "stageHistory.$[h].photos": [], "stageHistory.$[h].removedPhotos": [], "stageHistory.$[h].photoUrl": "", "stageHistory.$[h].photosArchived": true,
        "archive.deletedAt": new Date(), "archive.deletedFiles": removed,
      },
    },
    { arrayFilters: [{ "h.photoUrl": OWN_FILE }] }
  );
  return removed;
}
