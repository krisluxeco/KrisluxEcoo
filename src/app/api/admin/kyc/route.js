import { NextResponse } from "next/server";
import mongoose from "mongoose";
import connectDb from "@/lib/db";
import User from "@/models/user.model";
import PartnerApplication from "@/models/partnerApplication.model";
import { auth } from "@/auth";
import { requireAdmin } from "@/lib/adminAuth";
import { assignMaskedCode, maskedPrefix } from "@/lib/kycGuard";
import { DOC_KINDS, kycState, requiredDocs } from "@/lib/kycValidation";
import { INVITED_ROLES, PARTNER_ROLES, homeForRole } from "@/lib/roles";
import { fail, handleError } from "@/lib/apiError";
import { text } from "@/lib/supplyChain";
import { escapeHtml, getSiteUrl, sendMail, simpleEmail } from "@/lib/mailer";

export const dynamic = "force-dynamic";

const FIELDS =
  "firstName lastName email mobile role kycStatus maskedCode kycDocs companyName workshopDetails.workshopName trustScore isBlocked approvedAt createdAt kycLog inviteRole";

const present = (u) => {
  const files = (u.kycDocs?.files || []).map(({ kind, name, uploadedAt }) => ({ kind, name, uploadedAt }));
  const missing = u.kycDocs?.submittedAt
    ? requiredDocs(u.role, u.kycDocs?.country)
        // Partners who submitted before bank details were part of the form can still be approved.
        .filter((k) => k !== "bank_proof" || u.kycDocs.bank?.accountNumber)
        .filter((k) => !files.some((f) => f.kind === k))
        .map((k) => DOC_KINDS[k])
    : [];
  const invited = u.role === "user" && Boolean(u.inviteRole);
  return { ...u, role: invited ? u.inviteRole : u.role, invited, kycDocs: { ...u.kycDocs, files }, state: kycState(u), missing };
};

// Plain storefront customers who never applied are not partners, so they are left out.
const PARTNER_SCOPE = { $or: [{ role: { $in: PARTNER_ROLES } }, { role: "user", "kycDocs.submittedAt": { $ne: null } }, { role: "user", inviteRole: { $in: INVITED_ROLES } }] };

export async function GET() {
  try {
    const denied = await requireAdmin();
    if (denied) return denied;
    await connectDb();
    const users = await User.find(PARTNER_SCOPE).select(FIELDS).sort({ "kycDocs.submittedAt": -1, createdAt: -1 }).lean();
    return NextResponse.json({ users: users.map(present) });
  } catch (error) {
    return handleError(error, "KYC queue");
  }
}

export async function PATCH(req) {
  try {
    const denied = await requireAdmin();
    if (denied) return denied;
    const session = await auth();
    const { userId, kycStatus, role, rejectionReason } = await req.json();
    if (!mongoose.isValidObjectId(userId) || !["APPROVED", "REJECTED", "SUSPENDED"].includes(kycStatus)) {
      return fail("Choose an account and a decision.");
    }

    await connectDb();
    const target = await User.findById(userId);
    if (!target) return fail("Account not found.", 404);
    if (target.role === "admin") return fail("Admin accounts cannot be changed here.", 403);

    const reason = text(rejectionReason, 500);
    if (kycStatus === "APPROVED") {
      if (role !== undefined && !PARTNER_ROLES.includes(role)) return fail("Invalid role.");
      if (role) target.role = role;
      if (!PARTNER_ROLES.includes(target.role)) return fail("Choose a role for this account before approving.");
      if (!target.kycDocs?.submittedAt) return fail("This account has not submitted KYC yet.", 409);
      const { missing } = present(target.toObject());
      if (missing.length) return fail(`Cannot approve. Missing: ${missing.join(", ")}.`, 409);
      target.approvedBy = session.user.id;
      target.approvedAt = new Date();
      target.isBlocked = false;
      target.kycDocs.rejectionReason = "";
    } else {
      if (!reason) return fail("Write a reason. It is sent to the partner.");
      if (kycStatus === "REJECTED" && !target.kycDocs?.submittedAt) return fail("This account has not submitted KYC yet.", 409);
      if (kycStatus === "SUSPENDED") target.isBlocked = true;
      target.kycDocs.rejectionReason = reason;
    }
    target.kycStatus = kycStatus;
    target.kycLog.push({ action: kycStatus, role: target.role, reason, by: session.user.name || session.user.email, byId: session.user.id, at: new Date() });

    const needsCode = kycStatus === "APPROVED" && !target.maskedCode?.startsWith(maskedPrefix(target.role));
    for (let attempt = 0; ; attempt++) {
      if (needsCode) target.maskedCode = await assignMaskedCode(target.role);
      try {
        await target.save();
        break;
      } catch (err) {
        if (err.code !== 11000 || attempt >= 4) throw err; // another approval took the code: retry
      }
    }

    if (kycStatus === "APPROVED") {
      await PartnerApplication.updateOne(
        { userId: target._id, status: "invited" },
        { $set: { status: "approved" }, $push: { log: { status: "approved", note: `Partner code ${target.maskedCode}`, by: session.user.name || session.user.email, at: new Date() } } }
      );
    }

    const site = getSiteUrl(req);
    const mail = {
      APPROVED: {
        title: "Your KYC is approved",
        body: `Your KrisluxECO partner code is <strong>${escapeHtml(target.maskedCode)}</strong>. You can now use your workspace.`,
        href: `${site}${homeForRole(target.role)}`,
        label: "OPEN MY WORKSPACE",
      },
      REJECTED: {
        title: "Your KYC needs changes",
        body: `Please correct the following and submit again:<br/><strong>${escapeHtml(reason)}</strong>`,
        href: `${site}/onboarding/kyc`,
        label: "UPDATE MY KYC",
      },
      SUSPENDED: {
        title: "Your account is suspended",
        body: `Reason: ${escapeHtml(reason)}`,
        href: `${site}/user/contact-support`,
        label: "CONTACT US",
      },
    }[kycStatus];
    const { sent } = await sendMail({ to: target.email, subject: mail.title, html: simpleEmail(mail) });

    const user = await User.findById(target._id).select(FIELDS).lean();
    return NextResponse.json({ message: `Account ${kycStatus.toLowerCase()}`, emailed: sent, user: present(user) });
  } catch (error) {
    return handleError(error, "KYC decision");
  }
}
