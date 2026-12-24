import { NextResponse } from "next/server";
import { fail, handleError } from "@/lib/apiError";
import { resolveDriverLink } from "@/lib/driverLink";
import { captureBlocker } from "@/lib/captureAccess";
import { recordHandoverProof } from "@/lib/supplyChain";
import { openCaptureSession, readCapture, vaultCapture } from "@/lib/capture";

const STAGE = "3PL_HANDOVER";
export const maxDuration = 60;

// JSON body opens a live session; multipart body submits the handover photo.
export async function POST(req, { params }) {
  try {
    const { link, order, error, status } = await resolveDriverLink((await params).token);
    if (error) return fail(error, status);
    const blocker = captureBlocker(order, STAGE);
    if (blocker) return fail(blocker, 409);
    const ref = { orderId: order._id, stage: STAGE, actorId: link._id };

    if (!(req.headers.get("content-type") || "").includes("multipart/form-data")) return NextResponse.json(openCaptureSession(ref));

    const capture = await readCapture(await req.formData(), ref);
    const record = await vaultCapture(capture, { order, stage: STAGE, actorRole: "driver", reference: order.manufacturerPoCode });
    await recordHandoverProof(order._id);
    return NextResponse.json({ message: "Handover photo saved.", sha256: record.sha256Checksum }, { status: 201 });
  } catch (err) {
    return handleError(err, "Driver capture");
  }
}
