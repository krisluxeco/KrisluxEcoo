import crypto from "crypto";
import { requireApprovedSupplyChainUser } from "@/lib/kycGuard";
import User from "@/models/user.model";
import Quote from "@/models/quote.model";
import { ROLE_LABELS, VENDOR_ROLES } from "@/lib/roles";
import { RuleError } from "@/lib/supplyChain";
import { sendMail, getSiteUrl, manufacturerInviteEmail, kycInviteEmail } from "@/lib/mailer";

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

/**
 * Sends the private KYC invite. The account becomes a partner only when the link is opened and accepted,
 * so inviting an existing customer's email does not change that account before they agree.
 * Their business details are filled in by the invite API at that moment.
 */
export const invitePartner = async ({ role, email, firstName, lastName, mobile, companyName, workshopDetails }, req) => {
  let user = await User.findOne({ email });
  if (user) {
    if (user.role === "admin") throw new RuleError("This email belongs to an admin account. Use a different email.", 409);
    if (user.isBlocked || user.kycStatus === "SUSPENDED") throw new RuleError("The account with this email is blocked or suspended.", 409);
    if (user.kycStatus === "APPROVED") throw new RuleError(`This email is already an approved ${ROLE_LABELS[user.role]} account.`, 409);
    if (user.role !== "user" && user.role !== role) throw new RuleError(`This email is already registered as ${ROLE_LABELS[user.role]}. Use a different email.`, 409);
    if (user.role === "user" && (await Quote.exists({ userId: user._id }))) {
      throw new RuleError("This email has customer orders, which a partner account cannot open. Ask the partner for a different email.", 409);
    }
  } else {
    user = new User({ email, firstName, lastName, mobile, companyName, workshopDetails, role: "user", accountType: "customer" });
  }
  if (user.role === "user") user.inviteRole = role;

  const token = await issueInvite(user);
  const inviteUrl = `${getSiteUrl(req)}/invite/${token}`;
  const { subject, html } = kycInviteEmail({ firstName: user.firstName, companyName, inviteUrl, expiresHours: INVITE_TTL_HOURS });
  const { sent } = await sendMail({ to: user.email, subject, html });
  return { userId: user._id, inviteUrl, emailSent: sent };
};

/** Public-facing account state for the admin UI. */
export const manufacturerAccountState = (m) => {
  if (m.isBlocked) return "blocked";
  // Google accounts have no password, but submitting KYC proves they can sign in.
  if (m.password || m.lastLogin || m.kycDocs?.submittedAt) return "active";
  if (m.inviteTokenExpires && new Date(m.inviteTokenExpires) > new Date()) return "invited";
  return "invite_expired";
};
