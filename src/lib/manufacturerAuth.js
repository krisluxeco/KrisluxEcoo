import crypto from "crypto";
import { requireApprovedSupplyChainUser } from "@/lib/kycGuard";
import { VENDOR_ROLES } from "@/lib/roles";
import { sendMail, getSiteUrl, manufacturerInviteEmail } from "@/lib/mailer";

export const INVITE_TTL_HOURS = 48;

export const hashToken = (token) => crypto.createHash("sha256").update(String(token)).digest("hex");

/** Vendor portal gate: an approved manufacturer, exporter or trader (or an admin). */
export const requireManufacturerOrAdmin = () => requireApprovedSupplyChainUser(VENDOR_ROLES);

/** Creates a fresh single-use invite token, stores its hash and returns the raw token. */
export const issueInvite = async (user) => {
  const token = crypto.randomBytes(32).toString("hex");
  user.inviteTokenHash = hashToken(token);
  user.inviteTokenExpires = new Date(Date.now() + INVITE_TTL_HOURS * 60 * 60 * 1000);
  user.invitedAt = new Date();
  await user.save();
  return token;
};

/** Issues an invite and emails it. Returns the link so the admin can also share it manually. */
export const inviteManufacturer = async (user, req) => {
  const token = await issueInvite(user);
  const inviteUrl = `${getSiteUrl(req)}/invite/${token}`;
  const { subject, html } = manufacturerInviteEmail({
    firstName: user.firstName,
    workshopName: user.workshopDetails?.workshopName,
    inviteUrl,
    expiresHours: INVITE_TTL_HOURS,
  });
  const mail = await sendMail({ to: user.email, subject, html });
  return { inviteUrl, emailSent: mail.sent, emailError: mail.error };
};

/** Public-facing account state for the admin UI. */
export const manufacturerAccountState = (m) => {
  if (m.isBlocked) return "blocked";
  // Google accounts have no password, but submitting KYC proves they can sign in.
  if (m.password || m.lastLogin || m.kycDocs?.submittedAt) return "active";
  if (m.inviteTokenExpires && new Date(m.inviteTokenExpires) > new Date()) return "invited";
  return "invite_expired";
};
