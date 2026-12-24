import { NextResponse } from "next/server";
import { fail, handleError } from "@/lib/apiError";
import { resolveDriverLink } from "@/lib/driverLink";
import { captureBlocker, captureNeeds } from "@/lib/captureAccess";
import { recordHandoverProof, recordTransit } from "@/lib/supplyChain";
import { openCaptureSession, readCapture, vaultCapture } from "@/lib/capture";

const STAGES = ["3PL_HANDOVER", "DELIVERY_PROOF"];
export const maxDuration = 60;

// JSON body opens a live session; multipart body submits the photo.
// DELIVERY_PROOF also closes the delivery, so an order cannot be delivered without a photo.
export async function POST(req, { params }) {
  try {
    const { link, order, error, status } = await resolveDriverLink((await params).token);
    if (error) return fail(error, status);
    const isForm = (req.headers.get("content-type") || "").includes("multipart/form-data");
    const form = isForm ? await req.formData() : null;
    const asked = isForm ? form.get("checkpointStage") : (await req.json().catch(() => ({}))).checkpointStage;
    const stage = asked || "3PL_HANDOVER";
    if (!STAGES.includes(stage)) return fail("Invalid capture request.");
    if (stage === "DELIVERY_PROOF" && link.scope !== "full") return fail("Final delivery is confirmed by KrisluxECO. Take the cartons to the hub.", 403);
    const blocker = captureBlocker(order, stage);
    if (blocker) return fail(blocker, 409);
    const ref = { orderId: order._id, stage, actorId: link._id };
    if (!isForm) return NextResponse.json(openCaptureSession(ref));

    const capture = await readCapture(form, { ...ref, needs: captureNeeds(stage) });
    const record = await vaultCapture(capture, { order, stage, actorRole: "driver", reference: order.manufacturerPoCode });
    if (stage === "DELIVERY_PROOF") {
      await recordTransit({ order, action: "mark_delivered", lat: capture.gps.lat, lng: capture.gps.lng, source: "driver_link", proof: { method: "photo", receivedBy: capture.receivedBy }, req });
      return NextResponse.json({ message: "Delivery recorded. Thank you!", closed: true, sha256: record.sha256Checksum }, { status: 201 });
    }
    await recordHandoverProof(order._id);
    return NextResponse.json({ message: "Handover photo saved.", sha256: record.sha256Checksum }, { status: 201 });
  } catch (err) {
    return handleError(err, "Driver capture");
  }
}
