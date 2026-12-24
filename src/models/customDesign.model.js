import mongoose from "mongoose";

const customDesignSchema = new mongoose.Schema(
  {
    // Set only when the request was sent while signed in.
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, trim: true },
    phone: { type: String, trim: true, default: "" },
    category: { type: String, trim: true, default: "" },
    productName: { type: String, trim: true, default: "" },
    material: { type: String, trim: true, default: "" },
    dimensions: { type: String, trim: true, default: "" },
    quantity: { type: String, trim: true, default: "" },
    prepDayRange: { type: String, trim: true, default: "" },
    minPrepDays: { type: Number, default: null },
    maxPrepDays: { type: Number, default: null },
    description: { type: String, required: true },
    imageUrl: { type: String, trim: true, default: "" },
    linkedQuoteId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Quote",
      default: null,
    },
    status: {
      type: String,
      enum: ["Pending", "Reviewed", "Completed"],
      default: "Pending",
    },
  },
  { timestamps: true }
);

delete mongoose.models.CustomDesign;

export default mongoose.model("CustomDesign", customDesignSchema);
