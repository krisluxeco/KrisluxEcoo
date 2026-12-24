import mongoose from "mongoose";

const userSchema = new mongoose.Schema(
  {
    firstName: {
      type: String,
      required: true,
      trim: true,
    },

    // Google accounts can have a single name. The signup form still asks for both.
    lastName: {
      type: String,
      default: "",
      trim: true,
    },

    email: {
      type: String,
      unique: true,
      required: true,
      lowercase: true,
    },

    password: {
      type: String,
      required: false,
      default: null,
    },

    mobile: {
      type: String,
      default: "",
    },

    role: {
      type: String,
      enum: ["user", "admin", "manufacturer", "exporter", "trader", "3pl", "buyer"],
      default: "user",
    },

    // How a customer said they use the site at signup. It gives no access.
    // "customer" is no longer offered: older personal accounts, and suppliers who have not been invited yet.
    // "ask" = new Google account that has not chosen yet. "" = older account.
    accountType: {
      type: String,
      enum: ["", "ask", "customer", "buyer"],
      default: "",
    },

    // Zero-Trust KYC & Governance Gate
    maskedCode: {
      type: String,
      unique: true,
      sparse: true,
      trim: true,
      uppercase: true,
    },
    kycStatus: {
      type: String,
      enum: ["PENDING_APPROVAL", "APPROVED", "REJECTED", "SUSPENDED"],
      default: "PENDING_APPROVAL",
    },
    kycDocs: {
      gstin: { type: String, trim: true, default: "" },
      iecCode: { type: String, trim: true, default: "" },
      pan: { type: String, trim: true, default: "" },
      address: { type: String, trim: true, default: "" },
      email: { type: String, trim: true, lowercase: true, default: "" }, // business email
      bank: {
        accountName: { type: String, trim: true, default: "" },
        accountNumber: { type: String, trim: true, default: "" },
        ifsc: { type: String, trim: true, default: "" },
      },
      country: { type: String, trim: true, default: "India" },
      docUrls: { type: [String], default: [] }, // legacy
      // Private files: only a storage reference is kept, never a public URL.
      files: {
        type: [
          {
            _id: false,
            kind: { type: String, required: true },
            publicId: { type: String, required: true },
            resourceType: { type: String, default: "image" },
            format: { type: String, default: "" },
            name: { type: String, default: "" },
            size: { type: Number, default: 0 },
            uploadedAt: { type: Date, default: Date.now },
          },
        ],
        default: [],
      },
      submittedAt: { type: Date, default: null },
      rejectionReason: { type: String, trim: true, default: "" },
    },
    // Every KYC step, newest last. Entries are only ever added.
    kycLog: {
      type: [{ _id: false, action: String, role: String, reason: String, by: String, byId: mongoose.Schema.Types.ObjectId, at: { type: Date, default: Date.now } }],
      default: [],
    },
    approvedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    approvedAt: {
      type: Date,
      default: null,
    },
    trustScore: {
      type: Number,
      default: 100,
      min: 0,
      max: 100,
    },

    // Workshop / Manufacturer details (only used when role === "manufacturer")
    workshopDetails: {
      workshopName: { type: String, default: "" },
      artisanCluster: { type: String, default: "Begusarai, Bihar" },
      activeWeavers: { type: Number, default: 0 },
      specialization: { type: String, default: "" },
    },

    image: {
      type: String,
      default: "",
    },

    isVerified: {
      type: Boolean,
      default: false,
    },

    isOnline: {
      type: Boolean,
      default: false,
    },

    socketId: {
      type: String,
      default: null,
    },

    savedProducts: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: "Product" }],
      default: [],
    },

    // B2B Details
    companyName: {
      type: String,
      trim: true,
      default: "",
    },
    taxId: {
      type: String, // GST or VAT
      trim: true,
      default: "",
    },

    // Analytics & Tracking
    lastLogin: {
      type: Date,
      default: null,
    },
    totalTimeSpent: {
      type: Number, // in seconds
      default: 0,
    },
    quotesRequested: {
      type: Number, // how many times they initiated whatsapp intent
      default: 0,
    },

    // Account Management
    isBlocked: {
      type: Boolean,
      default: false,
    },
    
    // Password Reset OTP (only a hash of the code is stored)
    resetOtp: {
      type: String,
      default: null,
    },
    resetOtpExpires: {
      type: Date,
      default: null,
    },
    // Limits on reset codes: wrong tries on the current code, and codes sent in the current hour.
    resetOtpTries: { type: Number, default: 0 },
    resetOtpSentAt: { type: Date, default: null },
    resetOtpWindowStart: { type: Date, default: null },
    resetOtpCount: { type: Number, default: 0 },

    // Partner role this account gets when its invite link is accepted. Until then the role does not change.
    inviteRole: {
      type: String,
      enum: ["", "manufacturer", "exporter", "trader", "3pl"],
      default: "",
    },

    // Manufacturer invitation (only a SHA-256 hash of the token is stored)
    inviteTokenHash: {
      type: String,
      default: null,
      index: true,
    },
    inviteTokenExpires: {
      type: Date,
      default: null,
    },
    invitedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  },
);

if (mongoose.models.User) {
  if (
    !mongoose.models.User.schema.paths.savedProducts ||
    !mongoose.models.User.schema.paths.inviteTokenHash ||
    !mongoose.models.User.schema.paths.kycLog ||
    !mongoose.models.User.schema.paths.inviteRole ||
    !mongoose.models.User.schema.paths.resetOtpTries
  ) {
    delete mongoose.models.User;
  }
}

const User = mongoose.models.User || mongoose.model("User", userSchema);
export default User;
