import { NextResponse } from "next/server";
import mongoose from "mongoose";
import connectDb from "@/lib/db";
import PartnerApplication from "@/models/partnerApplication.model";
import { requireAdmin } from "@/lib/adminAuth";
import { temporaryUrl } from "@/lib/mediaStore";
import { fail, handleError } from "@/lib/apiError";

export const dynamic = "force-dynamic";

// GET ?id: redirects the admin to a link that expires in five minutes.
export async function GET(req) {
  try {
    const denied = await requireAdmin();
    if (denied) return denied;
    const id = new URL(req.url).searchParams.get("id");
    if (!mongoose.isValidObjectId(id)) return fail("Invalid application.");
    await connectDb();
    const app = await PartnerApplication.findById(id).select("catalogueFile").lean();
    if (!app?.catalogueFile?.publicId) return fail("Catalogue not found.", 404);
    return NextResponse.redirect(temporaryUrl(app.catalogueFile), { status: 302, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return handleError(error, "Catalogue file");
  }
}
