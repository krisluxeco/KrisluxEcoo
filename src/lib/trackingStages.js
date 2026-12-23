// Single source of truth for the production / tracking pipeline.
// Safe to import from both client components and server routes (no Node APIs).

export const STAGE_ORDER = [
  "order_received",
  "stem_curing",
  "weaving",
  "quality_inspection",
  "packed",
  "dispatched",
  "delivered",
];

export const STAGE_INFO = {
  order_received: {
    label: "Order received",
    title: "Order received",
    desc: "Your order is confirmed and waiting to be started.",
  },
  stem_curing: {
    label: "Preparing material",
    title: "Preparing material",
    desc: "The natural fibre is being cleaned and dried.",
  },
  weaving: {
    label: "Making product",
    title: "Making your product",
    desc: "Our artisans are making your pieces by hand.",
  },
  quality_inspection: {
    label: "Finishing and checking",
    title: "Finishing and quality check",
    desc: "Final finishing, then every piece is checked.",
  },
  packed: {
    label: "Packed",
    title: "Packed and ready to send",
    desc: "Packed in zero-plastic kraft cartons, awaiting courier pickup.",
  },
  dispatched: {
    label: "On the way",
    title: "On the way",
    desc: "Handed over to the courier and on its way to you.",
  },
  delivered: {
    label: "Delivered",
    title: "Delivered",
    desc: "Successfully delivered. Thank you for choosing KrisluxECO.",
  },
};

// Titles saved in the history of orders created before the names were simplified.
const OLD_TITLES = {
  "Order Received & Verified": "order_received",
  "Stem Harvesting & Sun Drying": "stem_curing",
  "Artisan Hand-Weaving in Progress": "weaving",
  "Bio-Enzyme Finish & Quality Check": "quality_inspection",
  "Packed & Ready for Dispatch": "packed",
  "Dispatched — In Transit": "dispatched",
};
export const historyTitle = (title) => STAGE_INFO[OLD_TITLES[title]]?.title || (title === "Reached En route" ? "Location update" : title);

// Manufacturers may move an order forward one step at a time, up to "packed".
// Dispatch and delivery are controlled by the admin (they need courier details).
export const MANUFACTURER_LAST_STAGE = "packed";

// Stages that trigger a customer email.
export const NOTIFY_STAGES = ["stem_curing", "dispatched", "delivered"];

export const stageIndex = (stage) => STAGE_ORDER.indexOf(stage);

export const nextStage = (stage) => {
  const i = stageIndex(stage);
  return i >= 0 && i < STAGE_ORDER.length - 1 ? STAGE_ORDER[i + 1] : null;
};

export const isValidStage = (stage) => STAGE_ORDER.includes(stage);

/**
 * Order status that should accompany a stage.
 * Returns null when the stage doesn't imply a status change (order_received),
 * so commercial statuses like "Quoted" / "Approved" are left untouched.
 */
export const statusForStage = (stage) => {
  if (stage === "delivered") return "Delivered";
  if (stage === "dispatched") return "Shipped";
  if (["stem_curing", "weaving", "quality_inspection", "packed"].includes(stage)) return "In Production";
  return null;
};

export const progressPercent = (stage) => {
  const i = stageIndex(stage);
  if (i < 0) return 0;
  return Math.round(((i + 1) / STAGE_ORDER.length) * 100);
};

// Order lifecycle split:
//  - Sales (Orders & Quotes page): Pending → Quoted → Sample Sent → Approved / Rejected
//  - Production (Production page): Approved → In Production → Shipped → Delivered
export const SALES_STATUSES = ["Pending", "Quoted", "Sample Sent", "Approved", "Rejected"];
export const PRODUCTION_STATUSES = ["Approved", "In Production", "Shipped", "Delivered"];
