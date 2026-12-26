import { stageIndex } from "@/lib/trackingStages";

// Order rules shared by the server and the admin screens (no Node APIs).

const at = (o) => stageIndex(o.currentStage || "order_received");

/** The dispatch deadline agreed when the PO was accepted has passed. */
export const dispatchLate = (o, now = Date.now()) =>
  !!o.slaDispatchDeadline && at(o) < stageIndex("dispatched") && new Date(o.slaDispatchDeadline).getTime() < now;

/** The buyer wrote notes or sent a file that no admin has checked for names and logos. */
export const briefUnchecked = (o) => !!(o.additionalInfo || o.customizationFileUrl) && !o.vendorBrief?.reviewedAt;

/** As above, on an order whose work has not started, so the manufacturer must not see it yet. */
export const briefPending = (o) => briefUnchecked(o) && !o.poAcceptedAt && at(o) === 0;

/** What the manufacturer may read. Work already running before this check existed keeps its instructions. */
export const vendorRequirements = (o) => {
  if (o.vendorBrief?.reviewedAt) return { note: o.vendorBrief.note || "", fileUrl: o.vendorBrief.fileUrl || "" };
  if (briefPending(o)) return { note: "", fileUrl: "" };
  return { note: o.additionalInfo || "", fileUrl: o.customizationFileUrl || "" };
};

/** The buyer's company. Older custom orders were saved with a placeholder, which must not be printed. */
export const buyerCompany = (c) => (c?.companyName === "Bespoke Custom Commission" ? "" : c?.companyName || "");

/** Documents an admin can download for an order: [type, label]. */
export const orderDocuments = (o) => {
  const priced = o.totalOrderValue > 0;
  return [
    ["vendor_po", "Purchase order"],
    ["seal_label", "Seal label"],
    o.vendorOrderValue > 0 && ["vendor_invoice", "Manufacturer payments"],
    priced && ["buyer_invoice", o.invoiceNumber ? "Tax invoice" : "Proforma invoice"],
    ["packing_list", "Packing list"],
    priced && ["eway_bill", "E-way bill data"],
    ["dispute_pdf", "Evidence pack"],
    o.dppActivated && ["dpp_label", "Passport QR"],
  ].filter(Boolean);
};

/** How we know that an order reached the customer. */
export const DELIVERY_PROOF = {
  photo: "Photo taken at the delivery",
  courier: "Courier's automatic update",
  tracking: "Courier website shows Delivered",
  customer: "Customer confirmed by phone or WhatsApp",
  receipt: "Signed delivery slip",
};
/** The ones an admin may record by hand. */
export const ADMIN_PROOFS = ["tracking", "customer", "receipt"];

/** Marked as delivered, but nothing shows that the customer has the goods. */
export const deliveryUnproved = (o) => o.currentStage === "delivered" && !o.deliveryProof?.method && !o.buyerVerifiedAt;
