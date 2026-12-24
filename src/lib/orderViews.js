import { PRODUCTION_STATUSES, STAGE_ORDER } from "@/lib/trackingStages";

const NOT_STARTED = [null, "order_received"];

// An order belongs on the production board once it is confirmed (Approved or later),
// or if it has already entered the pipeline. Pending/Quoted quotes stay on the Orders page.
export const PRODUCTION_SCOPE = {
  status: { $ne: "Rejected" },
  $or: [{ status: { $in: PRODUCTION_STATUSES } }, { currentStage: { $nin: [null, "order_received"] } }],
};

export const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const startOfToday = () => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
};

export const filterForView = (view, payoutOrderIds = []) => {
  const beforePacked = STAGE_ORDER.slice(0, STAGE_ORDER.indexOf("packed"));
  switch (view) {
    case "unassigned":
      return { assignedManufacturer: null, currentStage: { $nin: ["dispatched", "delivered"] } };
    // Not accepted by the manufacturer yet
    case "received":
      return { currentStage: { $in: NOT_STARTED } };
    case "terms":
      return { currentStage: { $in: NOT_STARTED }, vendorOrderValue: { $not: { $gt: 0 } } };
    case "waiting_accept":
      return { currentStage: { $in: NOT_STARTED }, assignedManufacturer: { $ne: null }, vendorOrderValue: { $gt: 0 }, poAcceptedAt: null };
    case "invoice_due":
      return { currentStage: { $in: ["packed", "dispatched", "delivered"] }, invoiceNumber: { $in: [null, ""] }, poAcceptedAt: { $ne: null } };
    case "in_production":
      return { currentStage: { $in: ["stem_curing", "weaving", "quality_inspection"] } };
    case "ready":
      return { currentStage: "packed" };
    case "shipped":
      return { currentStage: "dispatched" };
    case "delivered":
      return { currentStage: "delivered" };
    case "verify_pending":
      return { currentStage: "delivered", buyerVerifiedAt: null, poAcceptedAt: { $ne: null }, disputeFrozen: { $ne: true } };
    case "success":
      return { buyerVerifiedAt: { $ne: null }, disputeFrozen: { $ne: true } };
    case "qc_review":
      return { "qcReview.status": "PENDING", currentStage: { $in: ["quality_inspection", "packed"] } };
    case "disputes":
      return { disputeFrozen: true, disputeOutcome: { $ne: "VENDOR_FAULT" } };
    case "payout_due":
      return { _id: { $in: payoutOrderIds }, disputeFrozen: { $ne: true } };
    case "overdue":
      return {
        $or: [
          { targetCompletionDate: { $lt: startOfToday() }, currentStage: { $in: beforePacked } },
          { slaDispatchDeadline: { $lt: new Date() }, currentStage: { $nin: ["dispatched", "delivered"] } },
        ],
      };
    case "delivery_issue":
      return { "deliveryIssue.status": { $nin: [null, ""] }, currentStage: "dispatched", disputeFrozen: { $ne: true } };
    // Same rule as briefPending in orderRules.js
    case "brief":
      return {
        currentStage: { $in: NOT_STARTED },
        poAcceptedAt: null,
        "vendorBrief.reviewedAt": null,
        $or: [{ additionalInfo: { $nin: [null, ""] } }, { customizationFileUrl: { $nin: [null, ""] } }],
      };
    case "open":
      return { currentStage: { $ne: "delivered" } };
    case "custom_designs":
      return { source: "custom_design" };
    default:
      return {};
  }
};

export const ORDER_VIEWS = [
  "open", "custom_designs", "all", "received", "unassigned", "terms", "waiting_accept", "in_production", "ready", "shipped",
  "delivered", "overdue", "qc_review", "disputes", "payout_due", "invoice_due", "verify_pending", "success", "delivery_issue", "brief",
];
