import { NextResponse } from "next/server";
import connectDb from "@/lib/db";
import PartnerApplication from "@/models/partnerApplication.model";
import { fail, handleError } from "@/lib/apiError";
import { rateLimiter } from "@/lib/rateLimit";
import { text } from "@/lib/supplyChain";

const limited = rateLimiter(15, 10 * 60 * 1000);
// Only notes that were also emailed to the applicant. Invite notes are internal.
const EMAILED = ["shortlisted", "sample_testing", "passed", "rejected"];

/** Applicants have no account, so they need both the reference ID and the email they applied with. */
export async function POST(req) {
  try {
    const body = await req.json();
    const reference = text(body.reference, 40).toUpperCase();
    const email = text(body.email, 120).toLowerCase();
    if (!reference || !email) return fail("Enter your reference ID and email.");
    if (limited(req)) return fail("Too many tries. Please wait a few minutes.", 429);
    await connectDb();
    const app = await PartnerApplication.findOne({ reference, email }).select("status organisationName log").lean();
    if (!app) return fail("We could not find this application. Check the reference ID and email.", 404);
    const last = app.log?.at(-1);
    const note = EMAILED.includes(app.status) && last?.status === app.status ? last.note || "" : "";
    return NextResponse.json({ status: app.status, organisation: app.organisationName, note });
  } catch (error) {
    return handleError(error, "Application status");
  }
}
