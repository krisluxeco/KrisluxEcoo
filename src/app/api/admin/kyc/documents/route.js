import { NextResponse } from "next/server";
import mongoose from "mongoose";
import connectDb from "@/lib/db";
import User from "@/models/user.model";
import { requireAdmin } from "@/lib/adminAuth";
import { temporaryUrl } from "@/lib/mediaStore";
import { fail, handleError } from "@/lib/apiError";

export const dynamic = "force-dynamic";

// GET ?userId&kind: redirects the admin to a link that expires in five minutes.
export async function GET(req) {
  try {
    const denied = await requireAdmin();
    if (denied) return denied;
    const sp = new URL(req.url).searchParams;
    if (!mongoose.isValidObjectId(sp.get("userId"))) return fail("Invalid account.");
    await connectDb();
    const user = await User.findById(sp.get("userId")).select("kycDocs.files").lean();
    const file = user?.kycDocs?.files?.find((f) => f.kind === sp.get("kind"));
    if (!file) return fail("Document not found.", 404);
    return NextResponse.redirect(temporaryUrl(file), { status: 302, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return handleError(error, "KYC document");
  }
}
