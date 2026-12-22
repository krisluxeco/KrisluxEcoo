import mongoose from "mongoose";

const siteSettingsSchema = new mongoose.Schema(
  {
    key: { type: String, unique: true, default: "default" },
    showContact: { type: Boolean, default: true },
    showSupport: { type: Boolean, default: true },
    contactPhone: { type: String, trim: true, default: "+91 8893460358" },
    contactEmail: { type: String, trim: true, default: "infokrisluxeco@gmail.com" },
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
