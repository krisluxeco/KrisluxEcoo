import mongoose from "mongoose";

const escrowLedgerSchema = new mongoose.Schema(
  {
    orderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Quote",
      required: true,
      index: true,
    },
    trancheNumber: {
      type: Number,
      enum: [1, 2, 3],
      required: true,
    },
    label: {
      type: String,
      default: "",
    },
    percentage: {
      type: Number,
      required: true,
      min: 0,
      max: 100,
    },
    amount: {
      type: Number,
      required: true,
      min: 0,
    },
    releaseStatus: {
      type: String,
      enum: ["LOCKED", "ELIGIBLE", "RELEASED", "FROZEN_DISPUTE"],
      default: "LOCKED",
    },
    // Restored when a dispute is resolved in favour of continuing.
    statusBeforeFreeze: { type: String, default: "" },
    unlockedAt: {
      type: Date,
      default: null,
    },
    releasedAt: {
      type: Date,
      default: null,
    },
    payoutRef: {
      type: String,
      default: "",
    },
  },
  { timestamps: true }
);

escrowLedgerSchema.index({ orderId: 1, trancheNumber: 1 }, { unique: true });

delete mongoose.models.EscrowLedger;

export default mongoose.model("EscrowLedger", escrowLedgerSchema);
