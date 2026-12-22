import EscrowLedger from "@/models/escrowLedger.model";

export const WEIGHT_VARIANCE_LIMIT = 0.025; // 2.5%

export function buildTrancheSchedule(tier = "SMALL_50_50", totalValue = 0, customSplits = null) {
  const value = Math.max(0, Number(totalValue) || 0);
  if (tier === "BIG_50_25_25") {
    return [
      { trancheNumber: 1, label: "PO Acceptance (Upfront)", percentage: 50, amount: Math.round(value * 0.5) },
      { trancheNumber: 2, label: "Live QC & 3PL Handover", percentage: 25, amount: Math.round(value * 0.25) },
      { trancheNumber: 3, label: "Buyer Seal & Unboxing", percentage: 25, amount: Math.round(value * 0.25) },
    ];
  }
  if (tier === "CUSTOM" && Array.isArray(customSplits) && customSplits.length === 3) {
    return customSplits.map((pct, idx) => ({
      trancheNumber: idx + 1,
      label: ["Tranche 1", "Tranche 2", "Tranche 3"][idx],
      percentage: Number(pct) || 0,
      amount: Math.round(value * ((Number(pct) || 0) / 100)),
    }));
  }
  // Default SMALL_50_50
  return [
    { trancheNumber: 1, label: "PO Acceptance (Upfront)", percentage: 50, amount: Math.round(value * 0.5) },
    { trancheNumber: 2, label: "Mandatory Live QC Gate", percentage: 0, amount: 0 },
    { trancheNumber: 3, label: "Buyer Seal & Unboxing", percentage: 50, amount: Math.round(value * 0.5) },
  ];
}

export async function ensureOrderEscrow(order) {
  const existing = await EscrowLedger.find({ orderId: order._id }).sort({ trancheNumber: 1 });
  if (existing.length > 0) return existing;

  const schedule = buildTrancheSchedule(order.escrowTier || "SMALL_50_50", order.totalOrderValue || 0);
  const docs = await EscrowLedger.insertMany(
    schedule.map((s) => ({
      orderId: order._id,
      ...s,
      releaseStatus: "LOCKED",
    }))
  );
  return docs;
}

export async function unlockTranche(orderId, trancheNumber, autoRelease = false) {
  const now = new Date();
  return EscrowLedger.findOneAndUpdate(
    { orderId, trancheNumber, releaseStatus: { $ne: "FROZEN_DISPUTE" } },
    {
      $set: {
        releaseStatus: autoRelease ? "RELEASED" : "ELIGIBLE",
        unlockedAt: now,
        ...(autoRelease ? { releasedAt: now } : {}),
      },
    },
    { new: true }
  );
}

export async function freezeOrderEscrow(orderId) {
  return EscrowLedger.updateMany(
    { orderId, releaseStatus: { $in: ["LOCKED", "ELIGIBLE"] } },
    { $set: { releaseStatus: "FROZEN_DISPUTE" } }
  );
}

export function checkWeightVariance(declaredKg, verifiedKg) {
  const d = Number(declaredKg);
  const v = Number(verifiedKg);
  if (!Number.isFinite(d) || d <= 0 || !Number.isFinite(v) || v <= 0) {
    return { valid: true, variancePct: 0, exceeded: false };
  }
  const ratio = Math.abs(v - d) / d;
  return {
    valid: ratio <= WEIGHT_VARIANCE_LIMIT,
    variancePct: Number((ratio * 100).toFixed(2)),
    exceeded: ratio > WEIGHT_VARIANCE_LIMIT,
  };
}
