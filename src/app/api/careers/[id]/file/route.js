import { NextResponse } from "next/server";
import mongoose from "mongoose";
import connectDb from "@/lib/db";
import SiteSettings from "@/models/siteSettings.model";
import Vacancy from "@/models/vacancy.model";
import { openFilter } from "@/lib/careers";
import { temporaryUrl } from "@/lib/mediaStore";
import { fail, handleError } from "@/lib/apiError";

// GET: opens the PDF of a vacancy, only while visitors can see that vacancy.
export async function GET(req, { params }) {
  try {
    const { id } = await params;
    if (!mongoose.isValidObjectId(id)) return fail("Not found.", 404);
    await connectDb();
    const [settings, vacancy] = await Promise.all([
      SiteSettings.getOrCreate(),
      Vacancy.findOne({ _id: id, ...openFilter() }).select("file").lean(),
    ]);
    if (!settings.showCareers || !vacancy?.file?.publicId) return fail("Not found.", 404);
    return NextResponse.redirect(temporaryUrl(vacancy.file), { status: 302, headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return handleError(error, "Vacancy file");
  }
}
