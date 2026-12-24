import { NextResponse } from "next/server";
import { signCatalogueUpload } from "@/lib/mediaStore";
import { CATALOGUE_TYPES, MAX_CATALOGUE_BYTES } from "@/lib/partnerApplication";
import { rateLimiter } from "@/lib/rateLimit";
import { fail, handleError } from "@/lib/apiError";

const limited = rateLimiter(10, 10 * 60 * 1000);

// POST { name, size }: gives the browser permission to upload one catalogue to private storage.
export async function POST(req) {
  try {
    if (limited(req)) return fail("Too many uploads. Please wait a few minutes, or paste a link instead.", 429);
    const { name, size } = await req.json();
    const ext = String(name || "").split(".").pop().toLowerCase();
    if (!CATALOGUE_TYPES.includes(ext)) return fail("Upload a PDF, PPTX or ZIP file.");
    if (!(size > 0) || size > MAX_CATALOGUE_BYTES) return fail("The file must be smaller than 25 MB. You can paste a link instead.", 413);
    return NextResponse.json(signCatalogueUpload(ext));
  } catch (error) {
    return handleError(error, "Catalogue upload");
  }
}
