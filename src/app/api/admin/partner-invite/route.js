import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/adminAuth";
import { invitePartner } from "@/lib/manufacturerAuth";
import { EMAIL_RE } from "@/lib/partnerApplication";
import { fail, handleError } from "@/lib/apiError";
import { text } from "@/lib/supplyChain";

// POST: invites a logistics partner, or sends the invite again. Product suppliers are invited from Applications.
export async function POST(req) {
  try {
    const denied = await requireAdmin();
    if (denied) return denied;
    const body = await req.json();
    const email = text(body.email, 120).toLowerCase();
    const companyName = text(body.companyName, 200);
    const firstName = text(body.firstName, 60);
    if (!companyName || !firstName) return fail("Enter the company name and the contact person's name.");
    if (!EMAIL_RE.test(email)) return fail("Enter a valid email address.");
    const invite = await invitePartner({ role: "3pl", email, firstName, lastName: text(body.lastName, 60), mobile: text(body.mobile, 20), companyName }, req);
    return NextResponse.json({ inviteUrl: invite.inviteUrl, emailed: invite.emailSent }, { status: 201 });
  } catch (error) {
    return handleError(error, "Partner invite");
  }
}
