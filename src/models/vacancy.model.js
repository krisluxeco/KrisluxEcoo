import mongoose from "mongoose";
import { JOB_TYPES } from "@/lib/careers";

const vacancySchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    department: { type: String, trim: true, default: "" },
    location: { type: String, trim: true, default: "" },
    type: { type: String, enum: JOB_TYPES, default: JOB_TYPES[0] },
    experience: { type: String, trim: true, default: "" },
    salary: { type: String, trim: true, default: "" },
    openings: { type: Number, min: 1, default: 1 },
    description: { type: String, required: true, trim: true },
    requirements: { type: String, trim: true, default: "" },
    // YYYY-MM-DD in India time; "" means no last date.
    lastDate: { type: String, default: "" },
    isActive: { type: Boolean, default: true },
    // Optional PDF, kept in private storage and opened through /api/careers/[id]/file.
    file: { publicId: String, resourceType: String, format: String, name: String },
  },
  { timestamps: true }
);

export default mongoose.models.Vacancy || mongoose.model("Vacancy", vacancySchema);
