import { NextResponse } from "next/server";
import mongoose from "mongoose";
import connectDb from "@/lib/db";
import JobApplication from "@/models/jobApplication.model";
import { requireAdmin } from "@/lib/adminAuth";
import { temporaryUrl } from "@/lib/mediaStore";
import { fail, handleError } from "@/lib/apiError";

// GET: redirects the admin to the applicant's PDF with a link that expires in five minutes.
export async function GET(req, { params }) {
  try {
    const denied = await requireAdmin();
    if (denied) return denied;
    const { id } = await params;
    if (!mongoose.isValidObjectId(id)) return fail("Invalid application.");
    await connectDb();
    const app = await JobApplication.findById(id).select("cvFile").lean();
    if (!app?.cvFile?.publicId) return fail("CV not found.", 404);
    return NextResponse.redirect(temporaryUrl(app.cvFile), { status: 302, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return handleError(error, "CV file");
  }
}
