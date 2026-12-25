import mongoose from "mongoose";
import { JOB_APPLICATION_STATUSES } from "@/lib/jobApplication";

const jobApplicationSchema = new mongoose.Schema(
  {
    // null when someone sends a CV without choosing a job. The title stays even if the vacancy is deleted.
    vacancyId: { type: mongoose.Schema.Types.ObjectId, ref: "Vacancy", default: null },
    jobTitle: { type: String, required: true, trim: true },
    name: { type: String, required: true, trim: true },
    mobile: { type: String, required: true, trim: true },
    email: { type: String, required: true, trim: true, lowercase: true },
    city: { type: String, trim: true, default: "" },
    experience: { type: String, trim: true, default: "" },
    // One of these two: a Google Drive link, or a PDF in private storage.
    cvLink: { type: String, trim: true, default: "" },
    cvFile: { publicId: String, resourceType: String, format: String, name: String },
    message: { type: String, trim: true, default: "" },
    status: { type: String, enum: JOB_APPLICATION_STATUSES, default: "new" },
  },
  { timestamps: true }
);
jobApplicationSchema.index({ email: 1, vacancyId: 1 });

export default mongoose.models.JobApplication || mongoose.model("JobApplication", jobApplicationSchema);
