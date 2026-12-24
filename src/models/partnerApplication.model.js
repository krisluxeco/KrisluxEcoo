import mongoose from "mongoose";
import { APPLICATION_STATUSES } from "@/lib/partnerApplication";

// A manufacturer, exporter or trader asking to supply KrisluxECO. There is no login account at this point:
// the account is created by the private KYC invite, after samples pass.
const partnerApplicationSchema = new mongoose.Schema(
  {
    reference: { type: String, required: true, unique: true },
    partnerType: { type: String, enum: ["manufacturer", "exporter", "trader"], required: true },
    status: { type: String, enum: APPLICATION_STATUSES, default: "applied", index: true },

    organisationName: { type: String, required: true },
    contactPerson: { type: String, required: true },
    mobile: { type: String, required: true },
    email: { type: String, required: true, lowercase: true, index: true },
    state: { type: String, required: true },
    district: { type: String, required: true },
    entityType: { type: String, required: true },

    fibres: { type: [String], default: [] },
    categories: { type: [String], default: [] },
    monthlyCapacity: { type: Number, required: true },
    moq: { type: Number, required: true },

    // Private file: only a storage reference is kept, never a public URL.
    catalogueFile: {
      type: new mongoose.Schema({ publicId: String, resourceType: String, format: String, name: String, size: Number }, { _id: false }),
      default: null,
    },
    catalogueLink: { type: String, default: "" },

    canSample: { type: Boolean, required: true },
    dispatchTime: { type: String, default: "" },
    website: { type: String, default: "" },

    // Every step, newest last. Entries are only ever added.
    log: {
      type: [{ _id: false, status: String, note: String, by: String, at: { type: Date, default: Date.now } }],
      default: [],
    },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  },
  { timestamps: true }
);

const PartnerApplication = mongoose.models.PartnerApplication || mongoose.model("PartnerApplication", partnerApplicationSchema);
export default PartnerApplication;
