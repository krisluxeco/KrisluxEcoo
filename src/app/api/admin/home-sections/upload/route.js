import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/adminAuth";
import uploadOnCloudinary from "@/lib/cloudinary";
import { fail, handleError } from "@/lib/apiError";

export async function POST(req) {
  try {
    const denied = await requireAdmin();
    if (denied) return denied;
    const file = (await req.formData()).get("file");
    if (!file || typeof file === "string" || !["image/jpeg", "image/png", "image/webp"].includes(file.type)) return fail("Choose a JPG, PNG or WEBP picture.");
    if (file.size > 4 * 1024 * 1024) return fail("The picture must be smaller than 4 MB.");
    const url = await uploadOnCloudinary(file);
    if (!url) return fail("The picture did not upload. Please try again.", 502);
    return NextResponse.json({ url }, { status: 201 });
  } catch (error) {
    return handleError(error, "Section picture");
  }
}
