import { NextResponse } from "next/server";
import mongoose from "mongoose";
import connectDb from "@/lib/db";
import Quote from "@/models/quote.model";
import User from "@/models/user.model";
import { requireAdmin } from "@/lib/adminAuth";
import { syncEscrow } from "@/lib/escrowEngine";
import { fail, handleError } from "@/lib/apiError";
import { text } from "@/lib/supplyChain";
import { escapeHtml, getSiteUrl, sendMail, simpleEmail } from "@/lib/mailer";

// PATCH { orderId, decision: "APPROVED" | "REJECTED", note }
export async function PATCH(req) {
  try {
    const denied = await requireAdmin();
    if (denied) return denied;
    const { orderId, decision, note } = await req.json();
    if (!mongoose.isValidObjectId(orderId) || !["APPROVED", "REJECTED"].includes(decision)) return fail("Choose approve or reject.");
    const reason = text(note, 500);
    if (decision === "REJECTED" && !reason) return fail("Tell the manufacturer what to fix.");

    await connectDb();
    const order = await Quote.findOneAndUpdate(
      { _id: orderId, "qcReview.status": "PENDING", currentStage: { $in: ["quality_inspection", "packed"] } },
      {
        $set: {
          "qcReview.status": decision,
          "qcReview.note": reason,
          "qcReview.reviewedAt": new Date(),
          originQcApproved: decision === "APPROVED",
          // Rejected goods go back to the QC step.
          ...(decision === "REJECTED" ? { currentStage: "quality_inspection" } : {}),
        },
        $push: {
          stageHistory: {
            stage: "quality_inspection",
            title: decision === "APPROVED" ? "Live QC approved" : "Live QC sent back",
            note: reason,
            actor: "admin",
            internal: true,
            updatedAt: new Date(),
          },
        },
      },
      { returnDocument: "after" }
    );
    if (!order) return fail("There is no QC waiting for review on this order.", 409);
    await syncEscrow(order);

    const vendor = order.assignedManufacturer && (await User.findById(order.assignedManufacturer).select("email").lean());
    let sent = false;
    if (vendor?.email) {
      const title = decision === "APPROVED" ? `QC approved: ${order.manufacturerPoCode}` : `QC needs a new capture: ${order.manufacturerPoCode}`;
      ({ sent } = await sendMail({
        to: vendor.email,
        subject: title,
        html: simpleEmail({
          title,
          body: decision === "APPROVED" ? "You can hand the cartons to the transporter." : escapeHtml(reason),
          href: `${getSiteUrl(req)}/manufacturer`,
          label: "OPEN PORTAL",
        }),
      }));
    }
    return NextResponse.json({ message: `${decision === "APPROVED" ? "QC approved" : "Sent back to the manufacturer"}${sent ? "" : ". The email was not sent, so please tell the manufacturer directly."}` });
  } catch (error) {
    return handleError(error, "QC review");
  }
}
