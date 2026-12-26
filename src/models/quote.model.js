import mongoose from "mongoose";
import crypto from "crypto";
import { STAGE_ORDER } from "../lib/trackingStages";

const quoteItemSchema = new mongoose.Schema(
  {
    productId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Product",
      required: false, // Could be generic request
    },
    productName: { type: String, required: true },
    category: { type: String, trim: true, default: "" },
    material: { type: String, trim: true, default: "" },
    dimensions: { type: String, trim: true, default: "" },
    prepDayRange: { type: String, trim: true, default: "" },
    quantity: { type: Number, required: true, min: 1 },
    targetBudget: { type: Number },
  },
  { _id: false }
);

const quoteSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: false, // Optional, could be a guest
    },
    customerDetails: {
      companyName: { type: String, trim: true },
      contactPerson: { type: String, required: true, trim: true },
      email: { type: String, required: true, trim: true },
      phone: { type: String, required: true, trim: true },
      gstNumber: { type: String, trim: true },
      address: { type: String, trim: true },
    },
    items: {
      type: [quoteItemSchema],
      required: true,
      validate: {
        validator: (arr) => arr.length > 0,
        message: "At least one item is required in a quote",
      },
    },
    additionalInfo: { type: String, trim: true },
    customizationFileUrl: { type: String, trim: true },
    customizationFilePublicId: { type: String, trim: true },
    status: {
      type: String,
      enum: ["Pending", "Quoted", "Sample Sent", "Approved", "In Production", "Shipped", "Delivered", "Rejected"],
      default: "Pending",
    },
    source: {
      type: String,
      enum: ["quote", "custom_design"],
      default: "quote",
    },
    customDesignId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "CustomDesign",
      default: null,
    },
    // The admin's response to the user
    adminNotes: { type: String, trim: true },
    formalQuoteUrl: { type: String, trim: true },

    // Tracking & Production Pipeline (Double-Blind Protected)
    trackingCode: {
      type: String,
      unique: true,
      sparse: true,
      trim: true,
      uppercase: true,
    },
    // Dual-Masked Order & PO Codes (Blind-Shipping Isolation)
    buyerOrderCode: {
      type: String,
      unique: true,
      sparse: true,
      trim: true,
      uppercase: true,
    },
    manufacturerPoCode: {
      type: String,
      unique: true,
      sparse: true,
      trim: true,
      uppercase: true,
    },
    totalOrderValue: {
      type: Number,
      default: 0,
      min: 0,
    },
    // What KrisluxECO pays the workshop. Escrow is calculated on this value, so
    // the workshop never learns the buyer's price (totalOrderValue).
    vendorOrderValue: { type: Number, default: 0, min: 0 },
    // GST % already included in totalOrderValue. null = not configured.
    gstRatePct: { type: Number, default: null, min: 0, max: 40 },
    // Buyer, lines and prices for the invoice (see lib/invoice.js). Set by the admin.
    invoiceDraft: { type: mongoose.Schema.Types.Mixed, default: null },
    // Number of the live tax invoice, or "" when none is issued.
    invoiceNumber: { type: String, default: "" },
    customSplits: { type: [Number], default: undefined },
    slaDays: { type: Number, default: 14, min: 1, max: 365 },
    qcReview: {
      status: { type: String, enum: ["NONE", "PENDING", "APPROVED", "REJECTED"], default: "NONE" },
      note: { type: String, default: "" },
      submittedAt: { type: Date, default: null },
      reviewedAt: { type: Date, default: null },
    },
    pickedUpAt: { type: Date, default: null },
    // First proof that a carrier has the goods: a scan, a handover photo or an admin-recorded receipt.
    pickupProofAt: { type: Date, default: null },
    // Why we believe the customer has the goods. Admin only: it can name the person who received them.
    deliveryProof: {
      method: { type: String, enum: ["", "photo", "courier", "tracking", "customer", "receipt"], default: "" },
      receivedBy: { type: String, trim: true, default: "" },
      note: { type: String, trim: true, default: "" },
      at: { type: Date, default: null },
    },
    // Last return or failed delivery reported by the courier. Empty = none open.
    deliveryIssue: {
      status: { type: String, default: "" },
      place: { type: String, default: "" },
      at: { type: Date, default: null },
    },
    // The buyer's requirements after an admin removed names and logos. The manufacturer sees only this.
    vendorBrief: {
      note: { type: String, default: "" },
      fileUrl: { type: String, default: "" },
      reviewedAt: { type: Date, default: null },
    },
    lateAlertedAt: { type: Date, default: null },
    deliveredAt: { type: Date, default: null },
    buyerVerifiedAt: { type: Date, default: null },
    // Reason given when an admin accepted the delivery instead of the buyer.
    unboxingWaivedReason: { type: String, default: "" },
    disputeOutcome: { type: String, enum: ["", "RESUMED", "ACCEPTED", "VENDOR_FAULT"], default: "" },
    escrowTier: {
      type: String,
      enum: ["SMALL_50_50", "BIG_50_25_25", "CUSTOM"],
      default: "SMALL_50_50",
    },
    poAcceptedAt: {
      type: Date,
      default: null,
    },
    slaDispatchDeadline: {
      type: Date,
      default: null,
    },
    declaredWeightKg: {
      type: Number,
      default: null,
    },
    verifiedWeightKg: {
      type: Number,
      default: null,
    },
    sealCode: {
      type: String,
      trim: true,
      default: "",
    },
    sealQrHash: {
      type: String,
      unique: true,
      sparse: true,
      trim: true,
    },
    originQcApproved: {
      type: Boolean,
      default: false,
    },
    disputeFrozen: {
      type: Boolean,
      default: false,
    },
    disputeReason: {
      type: String,
      default: "",
    },
    dppActivated: {
      type: Boolean,
      default: false,
    },
    manufacturerInvoiceUrl: {
      type: String,
      default: "",
    },
    buyerInvoiceUrl: {
      type: String,
      default: "",
    },
    logisticsOrgId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    geoEvents: [
      {
        lat: { type: Number },
        lng: { type: Number },
        hubName: { type: String, default: "" },
        status: { type: String, default: "" },
        source: { type: String, default: "3pl" },
        // true = reveals the origin workshop; admin only
        internal: { type: Boolean, default: false },
        timestamp: { type: Date, default: Date.now },
      },
    ],
    assignedManufacturer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    targetCompletionDate: {
      type: Date,
      default: null,
    },
    currentStage: {
      type: String,
      enum: STAGE_ORDER,
      default: "order_received",
    },
    stageHistory: [
      {
        stage: { type: String, required: true },
        title: { type: String, required: true },
        note: { type: String, default: "" },
        // The first photo. Kept for entries saved before several photos were possible.
        photoUrl: { type: String, default: "" },
        // Up to 4 for each product. `item` is the position in `items`.
        photos: [{ _id: false, item: Number, name: String, url: String }],
        // Replaced by the workshop after sending. Admin only: never return this to a buyer or workshop.
        removedPhotos: [{ _id: false, name: String, url: String, at: Date }],
        // The photos were deleted from storage after the admin downloaded the order.
        photosArchived: { type: Boolean, default: false },
        // who made the change — never exposes identity, only the role
        actor: { type: String, enum: ["system", "admin", "manufacturer", "logistics", "buyer"], default: "system" },
        // internal = admin + workshop only. transit = hidden from the workshop (reveals destination).
        internal: { type: Boolean, default: false },
        transit: { type: Boolean, default: false },
        updatedAt: { type: Date, default: Date.now },
      },
    ],
    // Completed Orders section: ZIP downloaded, then photos and videos deleted. Admin only.
    archive: {
      downloadedAt: { type: Date, default: null },
      downloadedFiles: { type: Number, default: 0 },
      deletedAt: { type: Date, default: null },
      deletedFiles: { type: Number, default: 0 },
    },
    carrierDetails: {
      carrierName: { type: String, default: "" },
      trackingNumber: { type: String, default: "" },
      trackingUrl: { type: String, default: "" },
      dispatchDate: { type: Date, default: null },
      estimatedDelivery: { type: String, default: "" },
    },
  },
  { timestamps: true }
);

// Unambiguous alphabet (no 0/O, 1/I/L) — easy to read out over the phone.
const CODE_ALPHABET = "23456789ABCDEFGHJKMNPQRSTUVWXYZ";

const randomCode = (length = 8) => {
  let code = "";
  for (let i = 0; i < length; i++) code += CODE_ALPHABET[crypto.randomInt(CODE_ALPHABET.length)];
  return code;
};

export const generateTrackingCode = () => `KLX-${randomCode(8)}`;

const initialHistory = () => [
  {
    stage: "order_received",
    title: "Order Received & Verified",
    note: "Your inquiry has been registered with the KrisluxECO concierge.",
    actor: "system",
    updatedAt: new Date(),
  },
];

// Mongoose 9: pre hooks no longer receive `next` — use an async function instead.
quoteSchema.pre("save", async function () {
  if (!this.trackingCode) {
    for (let attempt = 0; attempt < 5; attempt++) {
      const candidate = generateTrackingCode();
      const taken = await this.constructor.exists({ trackingCode: candidate });
      if (!taken) {
        this.trackingCode = candidate;
        break;
      }
    }
    if (!this.trackingCode) throw new Error("Could not allocate a unique tracking code");
  }
  const yr = new Date().getFullYear();
  if (!this.buyerOrderCode) {
    this.buyerOrderCode = `KLX-ORD-${yr}-${randomCode(6)}`;
  }
  if (!this.manufacturerPoCode) {
    this.manufacturerPoCode = `MFR-PO-${yr}-${randomCode(6)}`;
  }
  // Independent random values: a code one party knows must never reveal another.
  if (!this.sealCode) {
    this.sealCode = `SEAL-${randomCode(10)}`;
  }
  if (!this.sealQrHash) {
    this.sealQrHash = crypto
      .createHash("sha256")
      .update(`${this.trackingCode}:${this.sealCode}:${yr}`)
      .digest("hex");
  }
  if (!this.stageHistory || this.stageHistory.length === 0) {
    this.stageHistory = initialHistory();
  }
});

/**
 * Back-fills tracking codes for orders created before tracking existed.
 * Mutates the passed documents/objects so callers can return them directly.
 */
quoteSchema.statics.ensureTrackingCodes = async function (orders) {
  for (const order of orders) {
    if (order.trackingCode) continue;
    for (let attempt = 0; attempt < 5; attempt++) {
      const candidate = generateTrackingCode();
      const res = await this.updateOne(
        { _id: order._id, trackingCode: { $in: [null, ""] } },
        {
          $set: { trackingCode: candidate, currentStage: order.currentStage || "order_received" },
          ...(order.stageHistory?.length ? {} : { $push: { stageHistory: { $each: initialHistory() } } }),
        }
      ).catch((err) => (err.code === 11000 ? null : Promise.reject(err)));
      if (res) {
        const fresh = await this.findById(order._id).select("trackingCode stageHistory currentStage").lean();
        order.trackingCode = fresh?.trackingCode;
        order.stageHistory = fresh?.stageHistory;
        order.currentStage = fresh?.currentStage;
        break;
      }
    }
  }
  return orders;
};

/** Fills in PO / order / seal codes on orders created before those fields existed. */
quoteSchema.statics.ensureOrderCodes = async function (orders) {
  for (const order of orders) {
    if (order.trackingCode && order.manufacturerPoCode && order.buyerOrderCode && order.sealCode) continue;
    const doc = await this.findById(order._id);
    if (!doc) continue;
    await doc.save({ validateModifiedOnly: true });
    for (const k of ["trackingCode", "manufacturerPoCode", "buyerOrderCode", "sealCode", "stageHistory"]) order[k] = doc.get(k);
  }
  return orders;
};

// In dev, hot reload keeps an old compiled model around — rebuild it if the schema changed.
if (mongoose.models.Quote && !mongoose.models.Quote.schema.path("archive.downloadedFiles")) {
  delete mongoose.models.Quote;
}

export default mongoose.models.Quote || mongoose.model("Quote", quoteSchema);
