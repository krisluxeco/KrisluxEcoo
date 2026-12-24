import mongoose from "mongoose";

const qcMediaVaultSchema = new mongoose.Schema(
  {
    orderId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Quote",
      required: true,
      index: true,
    },
    uploadedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: false,
    },
    actorRole: {
      type: String,
      enum: ["admin", "manufacturer", "exporter", "trader", "3pl", "driver", "buyer"],
      default: "manufacturer",
    },
    checkpointStage: {
      type: String,
      enum: ["PRE_DISPATCH_QC", "3PL_HANDOVER", "DELIVERY_PROOF", "BUYER_UNBOXING"],
      required: true,
    },
    mediaType: {
      type: String,
      enum: ["PHOTO", "VIDEO"],
      default: "PHOTO",
    },
    storageUrl: {
      type: String,
      required: true,
    },
    sha256Checksum: {
      type: String,
      required: true,
      index: true,
    },
    gpsLat: {
      type: Number,
      required: true,
    },
    gpsLng: {
      type: Number,
      required: true,
    },
    serverTimestamp: {
      type: Date,
      default: Date.now,
      required: true,
    },
    recordedWeightKg: {
      type: Number,
      default: null,
    },
    scannedSealCode: {
      type: String,
      default: "",
    },
    // One-time capture session id: the unique index makes a session usable once.
    captureNonce: { type: String, unique: true, sparse: true },
    gpsAccuracyM: { type: Number, default: null },
    isLiveCapture: {
      type: Boolean,
      default: true,
    },
    notes: {
      type: String,
      default: "",
    },
  },
  { timestamps: true }
);

delete mongoose.models.QcMediaVault;

export default mongoose.model("QcMediaVault", qcMediaVaultSchema);
