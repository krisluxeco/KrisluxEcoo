import mongoose from "mongoose";

// Settings saved before the move to our own address still hold this one. It is never shown again.
const OLD_EMAIL = "infokrisluxeco@gmail.com";

const siteSettingsSchema = new mongoose.Schema(
  {
    key: { type: String, unique: true, default: "default" },
    showContact: { type: Boolean, default: true },
    showSupport: { type: Boolean, default: true },
    contactPhone: { type: String, trim: true, default: "+91 8893460358" },
    contactEmail: { type: String, trim: true, default: "info@krisluxeco.com" },
    // Shown in the claims and returns policy; empty means contactEmail.
    claimsEmail: { type: String, trim: true, default: "" },
    // The public /careers page. Hidden until the admin turns it on.
    showCareers: { type: Boolean, default: false },
    careers: {
      // Where applications go; empty means contactEmail.
      email: { type: String, trim: true, default: "" },
    },
    // Women artisans in the direct cluster. Shown on every page that mentions the number.
    artisans: { type: Number, min: 1, default: 210 },
    // Printed on invoices. Admin only: never return this from a public API.
    company: {
      legalName: { type: String, trim: true, default: "" },
      address: { type: String, trim: true, default: "" },
      // Where drivers sent by a workshop bring the cartons. Shown on the driver's page.
      hubAddress: { type: String, trim: true, default: "" },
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
      contactEmail: "info@krisluxeco.com",
    });
  }
  if (settings.contactEmail === OLD_EMAIL) settings.contactEmail = "info@krisluxeco.com";
  return settings;
};

delete mongoose.models.SiteSettings;

export default mongoose.model("SiteSettings", siteSettingsSchema);
