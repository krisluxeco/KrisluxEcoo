import connectDb from "@/lib/db";
import User from "@/models/user.model";
import { auth } from "@/auth";
import { kycState } from "@/lib/kycValidation";

const KYC_MESSAGES = {
  not_submitted: "Please complete your KYC to continue.",
  review: "Your KYC is being reviewed by KrisluxECO.",
  rejected: "Your KYC needs changes. Please check it and submit again.",
};

/**
 * The mandatory approval gate. Role, block and KYC status are always read from
 * the database (never the session token), so admin decisions apply immediately.
 * Admins pass. Everyone else needs an allowed role AND kycStatus APPROVED.
 */
export async function requireApprovedSupplyChainUser(allowedRoles = []) {
  const session = await auth();
  if (!session?.user?.id) return { error: "Please sign in to continue.", status: 401, user: null };

  await connectDb();
  const user = await User.findById(session.user.id).select(
    "firstName lastName email role kycStatus kycDocs.submittedAt maskedCode isBlocked workshopDetails trustScore companyName"
  );
  if (!user) return { error: "Account not found.", status: 401, user: null };
  if (user.isBlocked || user.kycStatus === "SUSPENDED") {
    return { error: "Your account has been suspended. Contact KrisluxECO.", status: 403, user: null };
  }
  if (user.role === "admin") return { error: null, status: 200, user };
  if (allowedRoles.length && !allowedRoles.includes(user.role)) {
    return { error: "You do not have access to this.", status: 403, user: null };
  }
  if (user.kycStatus !== "APPROVED") {
    return { error: KYC_MESSAGES[kycState(user)], code: "KYC_REQUIRED", status: 403, user: null };
  }
  return { error: null, status: 200, user };
}

const PREFIX = {
  manufacturer: "KLX-MFR",
  exporter: "KLX-EXP",
  trader: "KLX-TRD",
  "3pl": "KLX-3PL",
  buyer: "KLX-BYR",
};
export const maskedPrefix = (role) => PREFIX[role] || "KLX-BYR";

/** Next free code such as KLX-MFR-001. The unique index settles races; callers retry. */
export async function assignMaskedCode(role) {
  const prefix = maskedPrefix(role);
  const rows = await User.find({ maskedCode: new RegExp(`^${prefix}-\\d+$`) }).select("maskedCode").lean();
  const max = rows.reduce((m, r) => Math.max(m, parseInt(r.maskedCode.slice(prefix.length + 1), 10) || 0), 0);
  return `${prefix}-${String(max + 1).padStart(3, "0")}`;
}
