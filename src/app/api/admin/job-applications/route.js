import { NextResponse } from "next/server";
import connectDb from "@/lib/db";
import JobApplication from "@/models/jobApplication.model";
import { requireAdmin } from "@/lib/adminAuth";
import { handleError } from "@/lib/apiError";

export async function GET() {
  try {
    const denied = await requireAdmin();
    if (denied) return denied;
    await connectDb();
    return NextResponse.json(await JobApplication.find().sort({ createdAt: -1 }).lean());
  } catch (error) {
    return handleError(error, "Job applications");
  }
}
