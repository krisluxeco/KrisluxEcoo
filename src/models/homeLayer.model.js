import mongoose from "mongoose";

const homeLayerSchema = new mongoose.Schema(
  {
    pretitle: { type: String, trim: true, default: "Contract Procurement" },
    title: { type: String, required: true, trim: true },
    subtitle: { type: String, trim: true, default: "" },
    order: { type: Number, default: 0 },
    active: { type: Boolean, default: true },
    productIds: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: "Product" }],
      default: [],
    },
  },
  { timestamps: true }
);

delete mongoose.models.HomeLayer;

export default mongoose.model("HomeLayer", homeLayerSchema);
