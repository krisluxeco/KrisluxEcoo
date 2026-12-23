import mongoose from "mongoose";

// A tax invoice is never edited. A mistake is cancelled with a reason and a new number is issued.
const invoiceSchema = new mongoose.Schema(
  {
    orderId: { type: mongoose.Schema.Types.ObjectId, ref: "Quote", required: true },
    number: { type: String, required: true, unique: true },
    fy: { type: String, required: true },
    seq: { type: Number, required: true },
    status: { type: String, enum: ["ISSUED", "CANCELLED"], default: "ISSUED" },
    issuedAt: { type: Date, required: true },
    issuedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    // Seller, buyer, lines and totals exactly as printed.
    data: { type: mongoose.Schema.Types.Mixed, required: true },
    // The exact PDF, so later changes to company details or layout never alter it.
    pdf: { type: Buffer, required: true, select: false },
    sha256: { type: String, required: true },
    cancelledAt: { type: Date, default: null },
    cancelReason: { type: String, default: "" },
  },
  { timestamps: true }
);
invoiceSchema.index({ fy: 1, seq: 1 }, { unique: true });
// Only one live invoice per order.
invoiceSchema.index({ orderId: 1 }, { unique: true, partialFilterExpression: { status: "ISSUED" }, name: "one_live_invoice" });

export default mongoose.models.Invoice || mongoose.model("Invoice", invoiceSchema);
