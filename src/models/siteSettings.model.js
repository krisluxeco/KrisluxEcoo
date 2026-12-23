import mongoose from "mongoose";

const siteSettingsSchema = new mongoose.Schema(
  {
    key: { type: String, unique: true, default: "default" },
    showContact: { type: Boolean, default: true },
    showSupport: { type: Boolean, default: true },
    contactPhone: { type: String, trim: true, default: "+91 8893460358" },
    contactEmail: { type: String, trim: true, default: "infokrisluxeco@gmail.com" },
    // Printed on invoices. Admin only: never return this from a public API.
    company: {
      legalName: { type: String, trim: true, default: "" },
      address: { type: String, trim: true, default: "" },
      gstin: { type: String, trim: true, uppercase: true, default: "" },
      hsn: { type: String, trim: true, default: "" },
      lut: { type: String, trim: true, default: "" },
      accountName: { type: String, trim: true, default: "" },
      bankName: { type: String, trim: true, default: "" },
      accountNumber: { type: String, trim: true, default: "" },
      ifsc: { type: String, trim: true, uppercase: true, default: "" },
      upi: { type: String, trim: true, default: "" },
    },
  },
  { timestamps: true }
);

siteSettingsSchema.statics.getOrCreate = async function () {
  let settings = await this.findOne({ key: "default" });
  if (!settings) {
    settings = await this.create({
      key: "default",
      showContact: true,
      showSupport: true,
      contactPhone: "+91 8893460358",
      contactEmail: "infokrisluxeco@gmail.com",
    });
  }
  return settings;
};

delete mongoose.models.SiteSettings;

export default mongoose.model("SiteSettings", siteSettingsSchema);
