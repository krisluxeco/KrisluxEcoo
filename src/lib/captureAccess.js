import mongoose from "mongoose";
import Quote from "@/models/quote.model";
import { requireApprovedSupplyChainUser } from "@/lib/kycGuard";
import { BUYER_ROLES, VENDOR_ROLES } from "@/lib/roles";

const RULES = {
  PRE_DISPATCH_QC: { roles: VENDOR_ROLES, owner: "assignedManufacturer", needs: { weight: true, seal: true } },
  "3PL_HANDOVER": { roles: ["3pl"], owner: "logisticsOrgId", needs: {} },
  DELIVERY_PROOF: { roles: ["3pl"], owner: "logisticsOrgId", needs: { receiver: true } },
  BUYER_UNBOXING: { roles: BUYER_ROLES, owner: "userId", needs: { weight: true, seal: true, video: true } },
};

export const captureNeeds = (stage) => RULES[stage].needs;

/** Why evidence cannot be recorded at this point, or "" when it can. */
export const captureBlocker = (order, stage) => {
  const s = order.currentStage || "order_received";
  if (order.disputeFrozen) return "This order is under dispute review.";
  if (stage === "PRE_DISPATCH_QC") {
    if (!order.poAcceptedAt) return "Accept the purchase order first.";
    if (!["quality_inspection", "packed"].includes(s)) return "Live QC opens at the Finishing and checking step.";
    if (order.qcReview?.status === "APPROVED") return "QC is already approved.";
  } else if (stage === "3PL_HANDOVER") {
    if (!["packed", "dispatched"].includes(s)) return "Handover photos open once the order is packed.";
  } else if (stage === "DELIVERY_PROOF") {
    if (s !== "dispatched") return "Confirm the pickup before you record the delivery.";
  } else {
    if (order.buyerVerifiedAt) return "This delivery is already verified.";
    if (!["dispatched", "delivered"].includes(s)) return "Verification opens once your order has been dispatched.";
  }
  return "";
};

/** Only the party that owns a checkpoint may record it. */
export async function findCaptureOrder(orderId, stage) {
  const rule = Object.hasOwn(RULES, String(stage)) ? RULES[stage] : null;
  if (!rule || !mongoose.isValidObjectId(orderId)) return { error: "Invalid capture request.", status: 400 };
  const gate = await requireApprovedSupplyChainUser(rule.roles);
  if (gate.error) return gate;
  const order = await Quote.findOne({ _id: orderId, [rule.owner]: gate.user._id });
  if (!order) return { error: "Order not found.", status: 404 };
  const blocker = captureBlocker(order, stage);
  if (blocker) return { error: blocker, status: 409 };
  return { user: gate.user, order, error: null };
}
