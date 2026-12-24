import mongoose from "mongoose";

// One list per home page section: "fibers" or "categories".
// No record means the admin has not changed that section yet, so the built-in list is used.
const homeSectionSchema = new mongoose.Schema(
  {
    key: { type: String, enum: ["fibers", "categories"], required: true, unique: true },
    version: { type: Number, default: 1 },
    items: {
      type: [
        {
          _id: false,
          name: { type: String, required: true },
          image: { type: String, default: "" },
          active: { type: Boolean, default: true },
          // Fibers only
          localName: { type: String, default: "" },
          description: { type: String, default: "" },
          applications: { type: String, default: "" },
        },
      ],
      default: [],
    },
  },
  { timestamps: true }
);

export default mongoose.models.HomeSection || mongoose.model("HomeSection", homeSectionSchema);
