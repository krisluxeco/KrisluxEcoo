import { NextResponse } from "next/server";
import { fail, handleError } from "@/lib/apiError";
import { openCaptureSession } from "@/lib/capture";
import { findCaptureOrder } from "@/lib/captureAccess";

// Opens a single-use live-capture session after checking who may capture what.
export async function POST(req) {
  try {
    const { orderId, checkpointStage } = await req.json();
    const { user, error, status, code } = await findCaptureOrder(orderId, checkpointStage);
    if (error) return fail(error, status, { code });
    return NextResponse.json(openCaptureSession({ orderId, stage: checkpointStage, actorId: user._id }));
  } catch (err) {
    return handleError(err, "Capture session");
  }
}
