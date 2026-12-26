import Quote from "@/models/quote.model";
import User from "@/models/user.model";
import DriverOtpLink from "@/models/driverOtpLink.model";
import { STAGE_INFO, historyTitle, stageIndex } from "@/lib/trackingStages";
import { syncEscrow, freezeOrderEscrow, checkWeightVariance } from "@/lib/escrowEngine";
import { briefPending, vendorRequirements } from "@/lib/orderRules";
import { entryPhotos } from "@/lib/progressPhotos";
import { hubByName, hubForCoords, parseCoords, nearPlace } from "@/lib/hubs";
import { sendMail, getSiteUrl, orderStageEmail, escapeHtml, simpleEmail } from "@/lib/mailer";

/** An expected business-rule failure, safe to show to the user. */
export class RuleError extends Error {
  constructor(message, status = 409) {
    super(message);
    this.name = "RuleError";
    this.status = status;
  }
}

export const text = (v, max = 300) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const at = (stage) => stageIndex(stage);
const stageOf = (order) => order.currentStage || "order_received";
/** Query value for a stage; the oldest orders have no stored stage at all. */
export const stageMatch = (stage) => (!stage || stage === "order_received" ? { $in: ["order_received", null] } : stage);

/** Orders already moving before PO acceptance existed keep their old, ungated flow. */
export const isLegacyOrder = (order) => !order.poAcceptedAt && at(stageOf(order)) > 0;

/** The gates between stages. Throws when a move is not allowed yet. */
export function assertStageMove(order, to) {
  if (isLegacyOrder(order) || at(to) <= at(stageOf(order))) return;
  if (order.disputeFrozen) throw new RuleError("This order is frozen by a dispute. Resolve the dispute first.");
  if (!order.poAcceptedAt) throw new RuleError("The manufacturer must accept the purchase order before work can start.");
  const qc = order.qcReview?.status || "NONE";
  if (at(to) >= at("packed") && !["PENDING", "APPROVED"].includes(qc)) {
    throw new RuleError("Live QC (photo, weight and seal) must be recorded before the order can be marked packed.");
  }
  if (at(to) >= at("dispatched") && qc !== "APPROVED") {
    throw new RuleError("KrisluxECO must approve the live QC before the order can be dispatched.");
  }
}

/** Emails the customer. Never throws. */
export async function notifyCustomer(order, stage, req) {
  if (!order.customerDetails?.email) return false;
  const { subject, html } = orderStageEmail({
    contactPerson: order.customerDetails.contactPerson,
    trackingCode: order.trackingCode,
    stage,
    trackUrl: `${getSiteUrl(req)}/track?code=${encodeURIComponent(order.trackingCode)}`,
    carrier: order.carrierDetails,
  });
  return (await sendMail({ to: order.customerDetails.email, subject, html })).sent;
}

export async function notifyAdmin(subject, message, path, req) {
  if (!process.env.ADMIN_EMAIL) return;
  await sendMail({
    to: process.env.ADMIN_EMAIL,
    subject,
    html: simpleEmail({ title: subject, body: escapeHtml(message), href: `${getSiteUrl(req)}${path}`, label: "OPEN ADMIN" }),
  });
}

export async function adjustTrust(userId, delta) {
  if (!userId) return;
  await User.updateOne(
    { _id: userId },
    [{ $set: { trustScore: { $max: [0, { $min: [100, { $add: [{ $ifNull: ["$trustScore", 100] }, delta] }] }] } } }],
    { updatePipeline: true }
  );
}

const revokeDriverLinks = (orderId, reason) =>
  DriverOtpLink.updateMany({ orderId, revoked: false }, { $set: { revoked: true, revokedReason: reason } });

/**
 * Records a pickup, transit or delivery scan from a driver, 3PL or courier webhook.
 * The update is conditional on the stage that was checked, so two simultaneous
 * scans cannot advance an order twice.
 */
export async function recordTransit({ order, action, lat, lng, hubName, note, source, proof, req }) {
  const current = stageOf(order);
  const coords = parseCoords(lat, lng);
  const hub = hubForCoords(coords) || (coords ? null : hubByName(hubName));
  const place = text(hubName, 80) || (hub ? `${hub.name} region` : nearPlace(coords));
  const now = new Date();

  const event = {
    ...(coords || (hub ? { lat: hub.lat, lng: hub.lng } : {})),
    hubName: place || "Location not shared",
    source,
    timestamp: now,
    // The pickup point is the workshop: buyers must never see it.
    internal: action === "pickup",
  };
  const set = order.pickupProofAt ? {} : { pickupProofAt: now };
  let entry;

  if (action === "pickup") {
    if (current !== "packed") throw new RuleError("Pickup can only be confirmed once the order is packed.");
    assertStageMove(order, "dispatched");
    event.status = "PICKED_UP";
    Object.assign(set, { currentStage: "dispatched", status: "Shipped", pickedUpAt: now });
    if (!order.carrierDetails?.dispatchDate) set["carrierDetails.dispatchDate"] = now;
    entry = { stage: "dispatched", title: STAGE_INFO.dispatched.title, note: "" };
  } else if (action === "transit") {
    if (current !== "dispatched") throw new RuleError("Confirm pickup before sending location scans.");
    if (!place && !coords) throw new RuleError("Turn on location or enter the city you are in.", 400);
    event.status = "IN_TRANSIT";
    entry = { stage: "dispatched", title: `Reached ${event.hubName}`, note: text(note), transit: true };
  } else if (action === "mark_delivered") {
    if (current !== "dispatched") throw new RuleError("Only a shipment in transit can be marked delivered.");
    event.status = "DELIVERED";
    Object.assign(set, { currentStage: "delivered", status: "Delivered", deliveredAt: now, deliveryProof: { receivedBy: "", note: "", ...proof, at: now } });
    entry = { stage: "delivered", title: STAGE_INFO.delivered.title, note: "" };
  } else {
    throw new RuleError("Unknown action.", 400);
  }

  const updated = await Quote.findOneAndUpdate(
    { _id: order._id, currentStage: current },
    { $set: set, $push: { geoEvents: event, stageHistory: { ...entry, actor: "logistics", updatedAt: now } } },
    { returnDocument: "after" }
  );
  if (!updated) throw new RuleError("This shipment was just updated by someone else. Please refresh.");

  await syncEscrow(updated);
  if (action !== "transit") {
    if (action === "mark_delivered") await revokeDriverLinks(updated._id, "Shipment delivered");
    await notifyCustomer(updated, stageOf(updated), req);
  }
  return updated;
}

/** A handover photo proves the carrier has the goods. */
export async function recordHandoverProof(orderId) {
  const updated = await Quote.findOneAndUpdate({ _id: orderId, pickupProofAt: null }, { $set: { pickupProofAt: new Date() } }, { returnDocument: "after" });
  if (updated) await syncEscrow(updated);
}

/** A courier reported a return, loss or failed delivery. Returns false when this was already recorded. */
export async function recordDeliveryIssue({ order, status, place, req }) {
  const now = new Date();
  const updated = await Quote.findOneAndUpdate(
    { _id: order._id, currentStage: "dispatched", "deliveryIssue.status": { $ne: status } },
    {
      $set: { deliveryIssue: { status, place, at: now }, ...(order.pickupProofAt ? {} : { pickupProofAt: now }) },
      $push: {
        // Hidden from the buyer (internal) and from the workshop (transit).
        stageHistory: { stage: "dispatched", title: "Delivery problem reported by courier", note: `${status} (${place})`, actor: "logistics", internal: true, transit: true, updatedAt: now },
      },
    },
    { returnDocument: "after" }
  );
  if (!updated) return false;
  await syncEscrow(updated);
  await notifyAdmin(
    `Delivery problem: ${updated.trackingCode}`,
    `The courier reported "${status}" at ${place}. Call the courier and the buyer.`,
    `/admin/production?view=delivery_issue&order=${updated._id}`,
    req
  );
  return true;
}

/** Origin QC evidence: records weight and sends the order for admin review. */
export async function submitOriginQc({ order, weightKg, seal, req }) {
  const updated = await Quote.findOneAndUpdate(
    { _id: order._id, currentStage: stageOf(order), "qcReview.status": { $ne: "APPROVED" } },
    {
      $set: {
        declaredWeightKg: weightKg,
        "qcReview.status": "PENDING",
        "qcReview.note": "",
        "qcReview.submittedAt": new Date(),
      },
      $push: {
        stageHistory: {
          stage: stageOf(order),
          title: "Live QC recorded",
          note: `Weight ${weightKg} kg, seal ${seal} matched.`,
          actor: "manufacturer",
          internal: true,
          updatedAt: new Date(),
        },
      },
    },
    { returnDocument: "after" }
  );
  if (!updated) throw new RuleError("This order was just updated. Please refresh.");
  await notifyAdmin(
    `QC waiting for approval: ${updated.manufacturerPoCode}`,
    "A manufacturer has recorded live QC. Review the evidence and approve it so the order can be dispatched.",
    `/admin/production?view=qc_review&order=${updated._id}`,
    req
  );
  return updated;
}

/** Buyer unboxing: verifies the delivery, or freezes escrow on a mismatch. */
export async function submitUnboxing({ order, weightKg, seal, req }) {
  const sealOk = seal === (order.sealCode || "").toUpperCase();
  const weight = checkWeightVariance(order.declaredWeightKg, weightKg);
  const reason = !sealOk
    ? "Seal on the carton does not match the seal applied at origin"
    : weight.exceeded
    ? `Weight differs from origin by ${weight.variancePct}% (limit 2.5%)`
    : "";

  const now = new Date();
  const set = { verifiedWeightKg: weightKg };
  const history = [];
  if (reason) {
    Object.assign(set, { disputeFrozen: true, disputeReason: reason, disputeOutcome: "" });
    history.push({ stage: stageOf(order), title: "Unboxing mismatch: payouts frozen", note: reason, actor: "buyer", internal: true, updatedAt: now });
  } else {
    Object.assign(set, { buyerVerifiedAt: now, dppActivated: true, currentStage: "delivered", status: "Delivered" });
    if (!order.deliveredAt) set.deliveredAt = now;
    history.push({ stage: "delivered", title: "Unboxing verified by buyer", note: "Seal and weight matched.", actor: "buyer", updatedAt: now });
  }

  const updated = await Quote.findOneAndUpdate(
    { _id: order._id, buyerVerifiedAt: null, disputeFrozen: { $ne: true }, currentStage: { $in: ["dispatched", "delivered"] } },
    { $set: set, $push: { stageHistory: { $each: history } } },
    { returnDocument: "after" }
  );
  if (!updated) throw new RuleError("This delivery was already verified or is under review.");

  if (reason) {
    await freezeOrderEscrow(updated._id);
    await notifyAdmin(`RED ALERT: ${updated.buyerOrderCode}`, `${reason}. Remaining payouts are frozen until you resolve it.`, `/admin/production?view=disputes&order=${updated._id}`, req);
  } else {
    await syncEscrow(updated);
    await adjustTrust(updated.assignedManufacturer, 1);
    await adjustTrust(updated.logisticsOrgId, 1);
    await revokeDriverLinks(updated._id, "Shipment delivered");
  }
  return { order: updated, redAlert: !!reason, alertReason: reason };
}

/* ------------------------- What each party may see ------------------------- */

// Entries written by earlier versions put seal codes, factory GPS or driver
// details in customer-visible notes. Hide them.
const LEGACY_INTERNAL = /^(PO .+ Accepted|Live Origin QC|3PL Handover Verified|Buyer Unboxing)/;
const LEGACY_TRANSIT = /^(Transit Scan|Driver Delivery Handover|[A-Z0-9_]+ Hub Scan)/;

const plainEntry = (h) => ({ stage: h.stage, title: historyTitle(h.title), note: h.note, photos: entryPhotos(h).map(({ item, name, url }) => ({ item, name, url })), photosArchived: !!h.photosArchived, updatedAt: h.updatedAt });

export const publicHistory = (history = []) =>
  history
    .filter((h) => !h.internal && !LEGACY_INTERNAL.test(h.title))
    .map((h) => ({ ...plainEntry(h), ...(LEGACY_TRANSIT.test(h.title) ? { note: "" } : {}) }));

export const vendorHistory = (history = []) =>
  history.filter((h) => !h.transit && !LEGACY_TRANSIT.test(h.title)).map((h) => ({ ...plainEntry(h), id: h._id, own: h.actor === "manufacturer" }));

/** Older events have no `internal` flag and may be the factory, so drop their coordinates. */
export const publicGeoEvents = (events = []) =>
  events
    .filter((e) => !e.internal)
    .map((e) => ({
      hubName: e.hubName,
      status: e.status,
      timestamp: e.timestamp,
      ...(e.internal === false ? { lat: e.lat, lng: e.lng } : {}),
    }));

export const vendorView = (o, tranches = []) => ({
  _id: o._id,
  poCode: o.manufacturerPoCode,
  sealCode: o.sealCode,
  items: (o.items || []).map(({ productName, category, material, dimensions, quantity }) => ({ productName, category, material, dimensions, quantity })),
  additionalInfo: vendorRequirements(o).note,
  customizationFileUrl: vendorRequirements(o).fileUrl,
  requirementsPending: briefPending(o),
  currentStage: stageOf(o),
  stageHistory: vendorHistory(o.stageHistory),
  targetCompletionDate: o.targetCompletionDate,
  slaDispatchDeadline: o.slaDispatchDeadline,
  slaDays: o.slaDays || 14,
  poAcceptedAt: o.poAcceptedAt,
  termsReady: (o.vendorOrderValue || 0) > 0,
  payoutTotal: o.vendorOrderValue || 0,
  declaredWeightKg: o.declaredWeightKg,
  qcReview: { status: o.qcReview?.status || "NONE", note: o.qcReview?.note || "" },
  disputeFrozen: !!o.disputeFrozen,
  isLegacy: isLegacyOrder(o),
  // Rows from before vendor values existed were based on the buyer's price.
  payouts: o.vendorOrderValue > 0
    ? tranches.map(({ trancheNumber, label, percentage, amount, releaseStatus, releasedAt, payoutRef }) => ({
        trancheNumber, label, percentage, amount, releaseStatus, releasedAt, payoutRef,
      }))
    : [],
  createdAt: o.createdAt,
  updatedAt: o.updatedAt,
});

export const HUB_NAME = "KrisluxECO hub";

export const shipmentView = (o, { fullAddress, hubAddress = "" }) => ({
  _id: o._id,
  shipmentCode: fullAddress ? o.trackingCode : o.manufacturerPoCode,
  currentStage: stageOf(o),
  packages: (o.items || []).reduce((n, i) => n + (i.quantity || 0), 0),
  declaredWeightKg: o.declaredWeightKg,
  destination: fullAddress
    ? { address: o.customerDetails?.address || "Ask KrisluxECO for the address", name: o.customerDetails?.contactPerson || "", phone: o.customerDetails?.phone || "" }
    : { address: hubAddress || "Call KrisluxECO for the hub address before you start.", name: HUB_NAME, phone: "", isHub: true, addressMissing: !hubAddress },
  geoEvents: (o.geoEvents || [])
    .filter((e) => fullAddress || e.internal !== false || e.status === "PICKED_UP")
    .map((e) => ({ hubName: e.hubName, status: e.status, timestamp: e.timestamp, lat: e.lat, lng: e.lng })),
  updatedAt: o.updatedAt,
});
