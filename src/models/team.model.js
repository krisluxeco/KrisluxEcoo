import mongoose from "mongoose";

const text = { type: String, default: "" };

// One record holds the whole team in display order.
// No record means the admin has not changed the team yet, so the built-in list is used.
const teamSchema = new mongoose.Schema(
  {
    key: { type: String, default: "default", unique: true },
    version: { type: Number, default: 1 },
    items: {
      type: [
        {
          _id: false,
          name: { type: String, required: true },
          role: { type: String, required: true },
          image: { type: String, required: true },
          photoTop: { type: Boolean, default: false },
          university: text,
          badge: text,
          linkedin: text,
          instagram: text,
          email: text,
          active: { type: Boolean, default: true },
        },
      ],
      default: [],
    },
  },
  { timestamps: true }
);

export default mongoose.models.Team || mongoose.model("Team", teamSchema);
