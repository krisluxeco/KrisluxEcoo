import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/adminAuth";
import { MAX_UPLOAD_BYTES, sniffType, storeFile } from "@/lib/mediaStore";
import { fail, handleError } from "@/lib/apiError";

// POST a PDF with the job details. The answer is saved with the vacancy.
export async function POST(req) {
  try {
    const denied = await requireAdmin();
    if (denied) return denied;
    const file = (await req.formData()).get("file");
    if (!file || typeof file === "string") return fail("Choose a PDF file.");
    if (file.size > MAX_UPLOAD_BYTES) return fail("The PDF must be smaller than 4 MB.", 413);
    const buffer = Buffer.from(await file.arrayBuffer());
    if (sniffType(buffer)?.ext !== "pdf") return fail("Choose a PDF file.");
    const { publicId } = await storeFile(buffer, { folder: "vacancies", ext: "pdf", isPrivate: true });
    return NextResponse.json({ publicId, name: file.name }, { status: 201 });
  } catch (error) {
    return handleError(error, "Vacancy PDF");
  }
}
