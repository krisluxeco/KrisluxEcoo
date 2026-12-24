import { NextResponse } from "next/server";
import { fail, handleError } from "@/lib/apiError";
import { readCapture, vaultCapture } from "@/lib/capture";
import { captureNeeds, findCaptureOrder } from "@/lib/captureAccess";
import { recordHandoverProof, recordTransit, submitOriginQc, submitUnboxing } from "@/lib/supplyChain";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function POST(req) {
  try {
    const form = await req.formData();
    const orderId = form.get("orderId");
    const stage = form.get("checkpointStage");
    const { user, order, error, status, code } = await findCaptureOrder(orderId, stage);
    if (error) return fail(error, status, { code });

    const capture = await readCapture(form, { orderId, stage, actorId: user._id, needs: captureNeeds(stage) });
    if (stage === "PRE_DISPATCH_QC" && capture.seal !== order.sealCode.toUpperCase()) {
      return fail("This seal does not belong to this order. Check the label on the carton.");
    }

    const record = await vaultCapture(capture, {
      order,
      stage,
      actorRole: user.role === "user" ? "buyer" : user.role,
      userId: user._id,
      reference: stage === "BUYER_UNBOXING" ? order.buyerOrderCode : order.manufacturerPoCode,
    });

    let message = "Evidence saved.";
    let redAlert = false;
    if (stage === "PRE_DISPATCH_QC") {
      await submitOriginQc({ order, weightKg: capture.weightKg, seal: capture.seal, req });
      message = "Live QC saved and sent to KrisluxECO for approval.";
    } else if (stage === "3PL_HANDOVER") {
      await recordHandoverProof(order._id);
    } else if (stage === "DELIVERY_PROOF") {
      await recordTransit({ order, action: "mark_delivered", lat: capture.gps.lat, lng: capture.gps.lng, source: "3pl_portal", proof: { method: "photo", receivedBy: capture.receivedBy }, req });
      message = "Delivery recorded. Thank you!";
    } else if (stage === "BUYER_UNBOXING") {
      const result = await submitUnboxing({ order, weightKg: capture.weightKg, seal: capture.seal, req });
      redAlert = result.redAlert;
      message = redAlert
        ? `Mismatch found: ${result.alertReason}. Payment is on hold and our team has been alerted.`
        : "Verified. Seal and weight match. Thank you!";
    }
    return NextResponse.json({ message, redAlert, sha256: record.sha256Checksum }, { status: 201 });
  } catch (err) {
    return handleError(err, "QC upload");
  }
}
