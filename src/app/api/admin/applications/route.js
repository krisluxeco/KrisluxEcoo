import { NextResponse } from "next/server";
import mongoose from "mongoose";
import connectDb from "@/lib/db";
import PartnerApplication from "@/models/partnerApplication.model";
import User from "@/models/user.model";
import { auth } from "@/auth";
import { requireAdmin } from "@/lib/adminAuth";
import { EMAIL_RE, NEXT_STATUSES, NOTE_REQUIRED } from "@/lib/partnerApplication";
import { invitePartner } from "@/lib/manufacturerAuth";
import { fail, handleError } from "@/lib/apiError";
import { removePrivateFiles } from "@/lib/mediaStore";
import { text } from "@/lib/supplyChain";
import { escapeHtml, getSiteUrl, sendMail, simpleEmail } from "@/lib/mailer";

export const dynamic = "force-dynamic";

const present = (a) => ({ ...a, catalogueFile: a.catalogueFile?.publicId ? { name: a.catalogueFile.name, size: a.catalogueFile.size } : null });

const MAIL = {
  shortlisted: ["You are shortlisted", "Good news. Your products are shortlisted. The next step is Sample Testing."],
  sample_testing: ["Your samples are being tested", "We have your samples. Our quality team is checking finish, durability, moisture resistance and packaging."],
  passed: ["Your samples passed", "Your samples passed our quality check. We will send you a private invite for E-KYC next."],
  rejected: ["Update on your application", "Thank you for your interest. We cannot take your application forward at this time."],
};

export async function GET() {
  try {
    const denied = await requireAdmin();
    if (denied) return denied;
    await connectDb();
    const applications = await PartnerApplication.find().sort({ createdAt: -1 }).lean();
    return NextResponse.json({ applications: applications.map(present) });
  } catch (error) {
    return handleError(error, "Applications");
  }
}

// PATCH { id, action: "move", status, note } or { id, action: "invite", email }
export async function PATCH(req) {
  try {
    const denied = await requireAdmin();
    if (denied) return denied;
    const session = await auth();
    const body = await req.json();
    if (!mongoose.isValidObjectId(body.id)) return fail("Application not found.", 404);
    await connectDb();
    const app = await PartnerApplication.findById(body.id);
    if (!app) return fail("Application not found.", 404);
    const by = session.user.name || session.user.email;
    const from = app.status;

    // Conditional on the old status, so two admins cannot move the same application twice.
    const save = async (status, note, extra = {}) => {
      const saved = await PartnerApplication.findOneAndUpdate(
        { _id: app._id, status: from },
        { $set: { status, ...extra }, $push: { log: { status, note, by, at: new Date() } } },
        { returnDocument: "after" }
      ).lean();
      return saved && present(saved);
    };
    const changed = () => fail("This application was just changed by someone else. Please refresh.", 409);

    if (body.action === "invite") {
      if (!["passed", "invited"].includes(from)) return fail("Send the KYC invite after the samples pass.", 409);
      const email = text(body.email, 120).toLowerCase() || app.email;
      if (!EMAIL_RE.test(email)) return fail("Enter a valid email address.");
      const invited = app.userId && (await User.findById(app.userId).select("email inviteRole").lean());
      const otherEmail = invited && invited.email !== email;
      if (otherEmail && !invited.inviteRole) return fail(`This partner already accepted the invite as ${invited.email}.`, 409);
      const [firstName, ...rest] = app.contactPerson.split(/\s+/);
      const invite = await invitePartner(
        {
          role: app.partnerType,
          email,
          firstName,
          lastName: rest.join(" "),
          mobile: app.mobile,
          companyName: app.organisationName,
          workshopDetails: { workshopName: app.organisationName, artisanCluster: `${app.district}, ${app.state}`, specialization: app.fibres.join(", ") },
        },
        req
      );
      const application = await save("invited", `Invite sent to ${email}`, { userId: invite.userId });
      if (!application) return changed();
      // The link sent to the earlier email stops working.
      if (otherEmail) await User.updateOne({ _id: invited._id, inviteRole: { $ne: "" } }, { $set: { inviteRole: "", inviteTokenHash: null, inviteTokenExpires: null } });
      return NextResponse.json({ application, inviteUrl: invite.inviteUrl, emailed: invite.emailSent });
    }

    const { status } = body;
    const note = text(body.note, 1000);
    if (!NEXT_STATUSES[from].includes(status)) return fail("This step is not possible from the current stage.", 409);
    if (NOTE_REQUIRED.includes(status) && !note) return fail("Write a message. It is emailed to the partner.");

    if (from === "invited") {
      // Cancel the invite. Once it has been used, the decision belongs to KYC Approvals.
      const cancelled = await User.updateOne({ _id: app.userId, inviteRole: { $ne: "" } }, { $set: { inviteRole: "", inviteTokenHash: null, inviteTokenExpires: null } });
      if (!cancelled.matchedCount) return fail("This partner has already used the invite. Decide in KYC Approvals.", 409);
    }

    const application = await save(status, note);
    if (!application) return changed();

    let emailed = null;
    if (MAIL[status]) {
      const [title, line] = MAIL[status];
      const { sent } = await sendMail({
        to: app.email,
        subject: `${title}: ${app.reference}`,
        html: simpleEmail({
          title,
          body: `Hello ${escapeHtml(app.contactPerson)},<br/><br/>${line}${note ? `<br/><br/><strong>Message from our team:</strong><br/>${escapeHtml(note).replace(/\n/g, "<br/>")}` : ""}<br/><br/>Reference ID: <strong>${app.reference}</strong>`,
          href: status === "rejected" ? `${getSiteUrl(req)}/user/contact-support` : `${getSiteUrl(req)}/partners/status?ref=${app.reference}`,
          label: status === "rejected" ? "CONTACT US" : "CHECK MY STATUS",
        }),
      });
      emailed = sent;
    }
    return NextResponse.json({ application, emailed });
  } catch (error) {
    return handleError(error, "Application update");
  }
}

// DELETE ?id=  An invited or approved partner has an account, which is deleted from KYC Approvals.
export async function DELETE(req) {
  try {
    const denied = await requireAdmin();
    if (denied) return denied;
    const id = new URL(req.url).searchParams.get("id");
    if (!mongoose.isValidObjectId(id)) return fail("Application not found.", 404);
    await connectDb();
    const gone = await PartnerApplication.findOneAndDelete({ _id: id, status: { $nin: ["invited", "approved"] } }).lean();
    if (!gone) return fail("This partner already has an account. Delete the account in KYC Approvals first.", 409);
    if (gone.catalogueFile) await removePrivateFiles([gone.catalogueFile]);
    return NextResponse.json({ message: "Application deleted" });
  } catch (error) {
    return handleError(error, "Application delete");
  }
}
