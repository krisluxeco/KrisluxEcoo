import connectDb from "@/lib/db";
import User from "@/models/user.model";
import { auth } from "@/auth";

const EXTERNAL_GATED_ROLES = ["manufacturer", "exporter", "trader", "3pl", "buyer"];

/**
 * Mandatory Krisluxeco Approval Gate for protected supply chain APIs.
 * Admins always pass. External roles must be active (not blocked) and have kycStatus === "APPROVED".
 */
export async function requireApprovedSupplyChainUser(allowedRoles = []) {
  const session = await auth();
  if (!session?.user?.id) {
    return { error: "Authentication required", status: 401, user: null };
  }

  await connectDb();
  const user = await User.findById(session.user.id).select(
    "firstName lastName email role kycStatus maskedCode isBlocked workshopDetails trustScore companyName taxId"
  );

  if (!user) {
    return { error: "Account not found", status: 401, user: null };
  }
  if (user.isBlocked) {
    return { error: "Account is suspended", status: 403, user: null };
  }
  if (allowedRoles.length > 0 && !allowedRoles.includes(user.role) && user.role !== "admin") {
    return { error: "Insufficient role permissions", status: 403, user: null };
  }

  if (EXTERNAL_GATED_ROLES.includes(user.role) && user.kycStatus !== "APPROVED") {
    return {
      error: "KYC_PENDING_APPROVAL",
      status: 403,
      user,
      kycStatus: user.kycStatus,
    };
  }

  return { error: null, status: 200, user };
}

/**
 * Generates sequential masked codes like KLX-MFR-001, KLX-BYR-042, KLX-3PL-009.
 */
export async function assignMaskedCode(role) {
  const prefixMap = {
    manufacturer: "KLX-MFR",
    exporter: "KLX-EXP",
    trader: "KLX-TRD",
    "3pl": "KLX-3PL",
    buyer: "KLX-BYR",
    user: "KLX-BYR",
  };
  const prefix = prefixMap[role] || "KLX-ORG";
  const count = await User.countDocuments({ maskedCode: new RegExp(`^${prefix}-`) });
  for (let i = count + 1; i < count + 500; i++) {
    const candidate = `${prefix}-${String(i).padStart(3, "0")}`;
    const exists = await User.exists({ maskedCode: candidate });
    if (!exists) return candidate;
  }
  return `${prefix}-${Date.now().toString().slice(-4)}`;
}
