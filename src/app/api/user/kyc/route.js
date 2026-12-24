import { NextResponse } from "next/server";
import connectDb from "@/lib/db";
import User from "@/models/user.model";
import { auth } from "@/auth";
import { ROLE_LABELS } from "@/lib/roles";
import { DOC_KINDS, kycState, requiredDocs, validateKyc } from "@/lib/kycValidation";
import { fail, handleError } from "@/lib/apiError";
import { notifyAdmin } from "@/lib/supplyChain";

export const dynamic = "force-dynamic";

const safeUser = (u) => ({
  firstName: u.firstName,
  lastName: u.lastName,
  email: u.email,
  mobile: u.mobile,
  role: u.role,
  accountType: u.accountType || "",
  companyName: u.companyName,
  kycStatus: u.kycStatus,
  state: kycState(u),
  maskedCode: u.maskedCode || "",
  trustScore: u.trustScore,
  kycDocs: {
    gstin: u.kycDocs?.gstin || "",
    pan: u.kycDocs?.pan || "",
    iecCode: u.kycDocs?.iecCode || "",
    address: u.kycDocs?.address || "",
    email: u.kycDocs?.email || "",
    bank: {
      accountName: u.kycDocs?.bank?.accountName || "",
      accountNumber: u.kycDocs?.bank?.accountNumber || "",
      ifsc: u.kycDocs?.bank?.ifsc || "",
    },
    country: u.kycDocs?.country || "India",
    submittedAt: u.kycDocs?.submittedAt || null,
    rejectionReason: u.kycDocs?.rejectionReason || "",
    files: (u.kycDocs?.files || []).map(({ kind, name, uploadedAt }) => ({ kind, name, uploadedAt })),
  },
});

export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.id) return fail("Please sign in to continue.", 401);
    await connectDb();
    const user = await User.findById(session.user.id).lean();
    if (!user) return fail("Account not found.", 404);
    return NextResponse.json({ user: safeUser(user) });
  } catch (error) {
    return handleError(error, "KYC status");
  }
}

export async function POST(req) {
  try {
    const session = await auth();
    if (!session?.user?.id) return fail("Please sign in to continue.", 401);
    const body = await req.json();

    await connectDb();
    const user = await User.findById(session.user.id);
    if (!user) return fail("Account not found.", 404);
    if (user.role === "admin") return fail("Admin accounts do not need KYC.");
    if (user.isBlocked || user.kycStatus === "SUSPENDED") return fail("Your account is suspended. Contact KrisluxECO.", 403);
    if (user.kycStatus === "APPROVED") return fail("Your KYC is already approved. Contact KrisluxECO to change your details.", 409);

    // The form never decides the role. Customers can only verify as buyers; suppliers and
    // logistics partners get their role from an admin invite.
    const role = user.role === "user" ? "buyer" : user.role;

    const { errors, values } = validateKyc(body, role);
    const have = new Set((user.kycDocs?.files || []).map((f) => f.kind));
    for (const kind of requiredDocs(role, values.country)) {
      if (!have.has(kind)) errors[kind] = `Upload your ${DOC_KINDS[kind]}.`;
    }
    if (Object.keys(errors).length) return fail("Please fix the highlighted fields.", 400, { errors });

    if (values.gstin) {
      const clash = await User.exists({ _id: { $ne: user._id }, "kycDocs.gstin": values.gstin, kycStatus: "APPROVED", role });
      if (clash) return fail("This GSTIN is already registered.", 409, { errors: { gstin: "Already registered with another account." } });
    }

    // Conditional on status, so an approval made meanwhile is never overwritten.
    const updated = await User.findOneAndUpdate(
      { _id: user._id, kycStatus: { $in: ["PENDING_APPROVAL", "REJECTED", null] } },
      {
        $set: {
          role,
          companyName: values.companyName,
          taxId: values.gstin,
          mobile: values.mobile,
          kycStatus: "PENDING_APPROVAL",
          "kycDocs.gstin": values.gstin,
          "kycDocs.pan": values.pan,
          "kycDocs.iecCode": values.iecCode,
          "kycDocs.address": values.address,
          "kycDocs.email": values.email,
          "kycDocs.bank": { accountName: values.accountName, accountNumber: values.accountNumber, ifsc: values.ifsc },
          "kycDocs.country": values.country,
          "kycDocs.submittedAt": new Date(),
          "kycDocs.rejectionReason": "",
        },
        $push: { kycLog: { action: "SUBMITTED", role, by: `${user.firstName} ${user.lastName}`, byId: user._id, at: new Date() } },
      },
      { returnDocument: "after" }
    );
    if (!updated) return fail("Your KYC status just changed. Please refresh.", 409);

    await notifyAdmin("New KYC to review", `${values.companyName} (${ROLE_LABELS[role]}) has submitted KYC.`, "/admin/kyc", req);
    return NextResponse.json({ message: "KYC submitted. We will email you once it is reviewed.", user: safeUser(updated) });
  } catch (error) {
    return handleError(error, "KYC submit");
  }
}
