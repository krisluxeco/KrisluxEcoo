import mongoose from "mongoose";

export const DEFAULT_MATERIAL_TYPES = [
  {
    name: "Water Hyacinth Stem Fibre (Pliable Honey Weave)",
    description: "Sun-cured pliable stems ideal for baskets, planters, and trays",
    active: true,
  },
  {
    name: "River Siki Golden Grass (Aromatic Straw)",
    description: "Fine golden grass for intricate detailing and lampshades",
    active: true,
  },
  {
    name: "Seasoned Bamboo & Cane (Rigid Structural)",
    description: "High-strength structural frames for furniture and large urns",
    active: true,
  },
  {
    name: "Natural Organic Jute & Cotton Canvas Blend",
    description: "Soft-touch woven textile accents and interior linings",
    active: true,
  },
  {
    name: "Artisan Guild Recommended Fibre",
    description: "Our master weavers select the optimal fibre for your brief",
    active: true,
  },
];

export const DEFAULT_QUANTITY_TIERS = [
  { label: "1 – 5 Units (Bespoke Commission)", minDays: 7, maxDays: 10, active: true },
  { label: "6 – 25 Units (Limited Edition Series)", minDays: 12, maxDays: 18, active: true },
  { label: "25 – 100 Units (Project Batch)", minDays: 20, maxDays: 28, active: true },
  { label: "100+ Units (Hospitality Contract)", minDays: 30, maxDays: 45, active: true },
];

export const DEFAULT_EXTRA_CATEGORIES = [];

const materialTypeSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    description: { type: String, trim: true, default: "" },
    active: { type: Boolean, default: true },
  },
  { _id: false }
);

const quantityTierSchema = new mongoose.Schema(
  {
    label: { type: String, required: true, trim: true },
    minDays: { type: Number, required: true, min: 1, default: 7 },
    maxDays: { type: Number, required: true, min: 1, default: 14 },
    active: { type: Boolean, default: true },
  },
  { _id: false }
);

const categoryOverrideSchema = new mongoose.Schema(
  {
    category: { type: String, required: true, trim: true },
    quantityTiers: { type: [quantityTierSchema], default: [] },
    materialTypes: { type: [String], default: [] },
  },
  { _id: false }
);

const customProductSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    category: { type: String, trim: true, default: "" },
    color: { type: String, trim: true, default: "" },
  },
  { _id: false }
);

const customDesignConfigSchema = new mongoose.Schema(
  {
    key: { type: String, unique: true, default: "default" },
    categories: { type: [String], default: [] },
    customProducts: { type: [customProductSchema], default: [] },
    materialTypes: { type: [materialTypeSchema], default: DEFAULT_MATERIAL_TYPES },
    quantityTiers: { type: [quantityTierSchema], default: DEFAULT_QUANTITY_TIERS },
    extraCategories: { type: [String], default: DEFAULT_EXTRA_CATEGORIES },
    categoryOverrides: { type: [categoryOverrideSchema], default: [] },
  },
  { timestamps: true }
);

customDesignConfigSchema.statics.getOrCreate = async function () {
  let config = await this.findOne({ key: "default" });
  if (!config) {
    config = await this.create({
      key: "default",
      materialTypes: DEFAULT_MATERIAL_TYPES,
      quantityTiers: DEFAULT_QUANTITY_TIERS,
      extraCategories: DEFAULT_EXTRA_CATEGORIES,
    });
  }
  return config;
};

delete mongoose.models.CustomDesignConfig;

export default mongoose.model("CustomDesignConfig", customDesignConfigSchema);
