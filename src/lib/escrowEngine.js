import EscrowLedger from "@/models/escrowLedger.model";
import { stageIndex } from "@/lib/trackingStages";

// This is a ledger of what is owed and paid. It does not move money: an admin
// pays by bank and records the bank reference (UTR) when releasing a tranche.

export const WEIGHT_VARIANCE_LIMIT = 0.025; // 2.5%

const LABELS = ["PO accepted", "QC approved & picked up", "Buyer unboxing verified"];
const TIERS = { SMALL_50_50: [50, 0, 50], BIG_50_25_25: [50, 25, 25] };

export const isValidSplit = (s) =>
  Array.isArray(s) &&
  s.length === 3 &&
  s.every((n) => Number.isFinite(n) && n >= 0 && n <= 100) &&
  Math.abs(s.reduce((a, b) => a + b, 0) - 100) < 0.001;

export function buildTrancheSchedule(tier = "SMALL_50_50", totalValue = 0, customSplits = null) {
  const value = Math.max(0, Number(totalValue) || 0);
  let pct = TIERS[tier];
  if (tier === "CUSTOM") {
    if (!isValidSplit(customSplits)) throw new Error("Custom split must be three percentages that total 100.");
    pct = customSplits;
  }
  if (!pct) throw new Error("Unknown escrow tier");

  // Work in paise and give rounding differences to the last paid tranche.
  const totalPaise = Math.round(value * 100);
  const last = pct.reduce((acc, p, i) => (p > 0 ? i : acc), 0);
  const paise = pct.map((p) => Math.round((totalPaise * p) / 100));
  paise[last] += totalPaise - paise.reduce((a, b) => a + b, 0);
  return pct.map((percentage, i) => ({
    trancheNumber: i + 1,
    label: LABELS[i],
    percentage,
    amount: paise[i] / 100,
  }));
}

export const getTranches = (orderId) => EscrowLedger.find({ orderId }).sort({ trancheNumber: 1 }).lean();

/** Writes the schedule. Only call while nothing has been unlocked yet. */
export async function writeSchedule(order) {
  const schedule = buildTrancheSchedule(order.escrowTier, order.vendorOrderValue, order.customSplits);
  await EscrowLedger.bulkWrite(
    schedule.map(({ trancheNumber, ...rest }) => ({
      updateOne: {
        filter: { orderId: order._id, trancheNumber },
        update: { $set: rest, $setOnInsert: { releaseStatus: "LOCKED" } },
        upsert: true,
      },
    }))
  );
  return getTranches(order._id);
}

/** Which tranches the order's recorded facts have earned. */
export const earnedTranches = (order) => {
  if (!order.poAcceptedAt) return [];
  const earned = [1];
  // Marking an order dispatched is not enough: the carrier must have proved it holds the goods.
  const pickedUp = order.pickupProofAt || order.buyerVerifiedAt;
  if (pickedUp && order.qcReview?.status === "APPROVED" && stageIndex(order.currentStage) >= stageIndex("dispatched")) earned.push(2);
  if (order.buyerVerifiedAt) earned.push(3);
  return earned;
};

/**
 * Moves earned tranches LOCKED -> ELIGIBLE. Safe to call repeatedly: it never
 * downgrades a RELEASED tranche and does nothing while an order is frozen.
 */
export async function syncEscrow(order) {
  if (!order.disputeFrozen) {
    const earned = earnedTranches(order);
    if (earned.length) {
      await EscrowLedger.updateMany(
        { orderId: order._id, trancheNumber: { $in: earned }, percentage: { $gt: 0 }, releaseStatus: "LOCKED" },
        { $set: { releaseStatus: "ELIGIBLE", unlockedAt: new Date() } }
      );
    }
  }
  return getTranches(order._id);
}

export async function freezeOrderEscrow(orderId) {
  return EscrowLedger.updateMany(
    { orderId, releaseStatus: { $in: ["LOCKED", "ELIGIBLE"] } },
    [{ $set: { statusBeforeFreeze: "$releaseStatus", releaseStatus: "FROZEN_DISPUTE" } }],
    { updatePipeline: true }
  );
}

export async function unfreezeOrderEscrow(orderId) {
  return EscrowLedger.updateMany(
    { orderId, releaseStatus: "FROZEN_DISPUTE" },
    [
      {
        $set: {
          releaseStatus: { $cond: [{ $eq: ["$statusBeforeFreeze", "ELIGIBLE"] }, "ELIGIBLE", "LOCKED"] },
          statusBeforeFreeze: "",
        },
      },
    ],
    { updatePipeline: true }
  );
}

export function checkWeightVariance(declaredKg, verifiedKg) {
  const d = Number(declaredKg);
  const v = Number(verifiedKg);
  if (!(d > 0) || !(v > 0)) return { checked: false, variancePct: 0, exceeded: false };
  const ratio = Math.abs(v - d) / d;
  return {
    checked: true,
    variancePct: Number((ratio * 100).toFixed(2)),
    exceeded: ratio > WEIGHT_VARIANCE_LIMIT + 1e-9,
  };
}
