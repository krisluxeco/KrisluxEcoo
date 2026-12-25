import { NextResponse } from "next/server";
import mongoose from "mongoose";
import connectDb from "@/lib/db";
import JobApplication from "@/models/jobApplication.model";
import { requireAdmin } from "@/lib/adminAuth";
import { JOB_APPLICATION_STATUSES } from "@/lib/jobApplication";
import { removePrivateFiles } from "@/lib/mediaStore";
import { fail, handleError } from "@/lib/apiError";

// PATCH { status }
export async function PATCH(req, { params }) {
  try {
    const denied = await requireAdmin();
    if (denied) return denied;
    const { id } = await params;
    const { status } = await req.json();
    if (!mongoose.isValidObjectId(id) || !JOB_APPLICATION_STATUSES.includes(status)) return fail("Invalid request.");
    await connectDb();
    const saved = await JobApplication.findByIdAndUpdate(id, { $set: { status } });
    return saved ? NextResponse.json({ success: true }) : fail("Application not found.", 404);
  } catch (error) {
    return handleError(error, "Job application status");
  }
}

export async function DELETE(req, { params }) {
  try {
    const denied = await requireAdmin();
    if (denied) return denied;
    const { id } = await params;
    if (!mongoose.isValidObjectId(id)) return fail("Invalid application.");
    await connectDb();
    const old = await JobApplication.findByIdAndDelete(id);
    if (!old) return fail("Application not found.", 404);
    if (old.cvFile?.publicId) await removePrivateFiles([old.cvFile]);
    return NextResponse.json({ success: true });
  } catch (error) {
    return handleError(error, "Delete job application");
  }
}
