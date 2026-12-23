import { NextResponse } from "next/server";
import connectDb from "@/lib/db";
import User from "@/models/user.model";
import { auth } from "@/auth";
import { DOC_KINDS } from "@/lib/kycValidation";
import { MAX_UPLOAD_BYTES, sniffType, storeFile } from "@/lib/mediaStore";
import { fail, handleError } from "@/lib/apiError";

// POST multipart { kind, file }: stores one private KYC document (replaces the same kind).
export async function POST(req) {
  try {
    const session = await auth();
    if (!session?.user?.id) return fail("Please sign in to continue.", 401);
    const form = await req.formData();
    const kind = form.get("kind");
    const file = form.get("file");
    if (!Object.hasOwn(DOC_KINDS, kind)) return fail("Unknown document type.");
    if (!file || typeof file !== "object" || !file.size) return fail("Choose a file to upload.");
    if (file.size > MAX_UPLOAD_BYTES) return fail("The file must be smaller than 4 MB.", 413);

    await connectDb();
    const editable = { _id: session.user.id, isBlocked: { $ne: true }, kycStatus: { $in: ["PENDING_APPROVAL", "REJECTED", null] } };
    if (!(await User.exists(editable))) return fail("Your KYC can no longer be edited. Contact KrisluxECO.", 409);

    const buffer = Buffer.from(await file.arrayBuffer());
    const type = sniffType(buffer);
    if (!type || type.mime.startsWith("video/")) return fail("Upload a PDF, JPG or PNG file.");

    let stored;
    try {
      stored = await storeFile(buffer, { folder: "kyc", ext: type.ext, isPrivate: true });
    } catch (err) {
      console.error("KYC storage failed:", err);
      return fail("The document could not be saved. Please try again.", 502);
    }
    const doc = {
      kind,
      publicId: stored.publicId,
      resourceType: stored.resourceType,
      format: stored.format,
      name: String(file.name || "document").slice(0, 120),
      size: file.size,
      uploadedAt: new Date(),
    };
    const res = await User.updateOne(
      editable,
      [
        {
          $set: {
            "kycDocs.files": {
              $concatArrays: [
                { $filter: { input: { $ifNull: ["$kycDocs.files", []] }, cond: { $ne: ["$$this.kind", kind] } } },
                [{ $literal: doc }],
              ],
            },
          },
        },
      ],
      { updatePipeline: true }
    );
    if (!res.matchedCount) return fail("Your KYC can no longer be edited.", 409);
    return NextResponse.json({ file: { kind, name: doc.name, uploadedAt: doc.uploadedAt } }, { status: 201 });
  } catch (error) {
    return handleError(error, "KYC document upload");
  }
}
