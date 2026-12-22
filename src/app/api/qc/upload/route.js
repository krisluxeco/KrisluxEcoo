import { NextResponse } from "next/server";
import crypto from "crypto";
import connectDb from "@/lib/db";
import Quote from "@/models/quote.model";
import User from "@/models/user.model";
import QcMediaVault from "@/models/qcMediaVault.model";
import uploadOnCloudinary from "@/lib/cloudinary";
import { auth } from "@/auth";
import {
  ensureOrderEscrow,
  unlockTranche,
  freezeOrderEscrow,
  checkWeightVariance,
} from "@/lib/escrowEngine";

export const dynamic = "force-dynamic";

export async function GET(req) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const orderId = new URL(req.url).searchParams.get("orderId");
    if (!orderId) return NextResponse.json({ error: "orderId required" }, { status: 400 });

    await connectDb();
    const logs = await QcMediaVault.find({ orderId }).sort({ serverTimestamp: -1 }).lean();
    return NextResponse.json({ logs });
  } catch (error) {
    console.error("Error fetching QC vault:", error);
    return NextResponse.json({ error: "Failed to load QC media" }, { status: 500 });
  }
}

export async function POST(req) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const form = await req.formData();
    const orderId = form.get("orderId");
    const checkpointStage = form.get("checkpointStage");
    const mediaType = form.get("mediaType") === "VIDEO" ? "VIDEO" : "PHOTO";
    const gpsLat = Number(form.get("gpsLat")) || 0;
    const gpsLng = Number(form.get("gpsLng")) || 0;
    const recordedWeightRaw = form.get("recordedWeightKg");
    const recordedWeightKg = recordedWeightRaw ? Number(recordedWeightRaw) : null;
    const scannedSealCode = String(form.get("scannedSealCode") || "").trim().toUpperCase();
    const isLiveCapture = form.get("isLiveCapture") !== "false";
    const notes = String(form.get("notes") || "").trim();
    const file = form.get("file");

    if (!orderId || !checkpointStage || !file || typeof file !== "object" || file.size === 0) {
      return NextResponse.json(
        { error: "orderId, checkpointStage, and live capture file are required." },
        { status: 400 }
      );
    }

    if (!isLiveCapture) {
      return NextResponse.json(
        { error: "Gallery uploads are blocked. Only live camera capture is permitted." },
        { status: 400 }
      );
    }

    await connectDb();
    const order = await Quote.findById(orderId);
    if (!order) return NextResponse.json({ error: "Order not found" }, { status: 404 });

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const sha256Checksum = crypto.createHash("sha256").update(buffer).digest("hex");

    const storageUrl = await uploadOnCloudinary(file);
    const serverTimestamp = new Date();

    const record = await QcMediaVault.create({
      orderId: order._id,
      uploadedBy: session.user.id,
      actorRole: session.user.role || "manufacturer",
      checkpointStage,
      mediaType,
      storageUrl,
      sha256Checksum,
      gpsLat,
      gpsLng,
      serverTimestamp,
      recordedWeightKg,
      scannedSealCode,
      isLiveCapture: true,
      notes,
    });

    await ensureOrderEscrow(order);

    let redAlert = false;
    let alertReason = "";

    if (checkpointStage === "PRE_DISPATCH_QC") {
      if (recordedWeightKg) order.declaredWeightKg = recordedWeightKg;
      order.stageHistory.push({
        stage: order.currentStage || "quality_inspection",
        title: "Live Origin QC & Scale Weight Locked",
        note: `Weight: ${recordedWeightKg ?? "—"} kg | Seal: ${order.sealCode} | SHA-256: ${sha256Checksum.slice(0, 12)}…`,
        photoUrl: storageUrl,
        actor: "manufacturer",
        updatedAt: serverTimestamp,
      });
      await order.save();
    } else if (checkpointStage === "3PL_HANDOVER") {
      if (order.escrowTier === "BIG_50_25_25") {
        await unlockTranche(order._id, 2, false);
      }
      order.stageHistory.push({
        stage: "dispatched",
        title: "3PL Handover Verified",
        note: `Handover GPS (${gpsLat.toFixed(4)}, ${gpsLng.toFixed(4)}) | SHA-256: ${sha256Checksum.slice(0, 12)}…`,
        photoUrl: storageUrl,
        actor: "system",
        updatedAt: serverTimestamp,
      });
      await order.save();
    } else if (checkpointStage === "BUYER_UNBOXING") {
      if (recordedWeightKg) order.verifiedWeightKg = recordedWeightKg;

      const sealMismatch =
        order.sealCode && scannedSealCode && scannedSealCode !== order.sealCode.toUpperCase();
      const weightCheck = checkWeightVariance(order.declaredWeightKg, recordedWeightKg);

      if (sealMismatch || weightCheck.exceeded) {
        redAlert = true;
        alertReason = sealMismatch
          ? `Seal QR mismatch (expected ${order.sealCode}, scanned ${scannedSealCode})`
          : `Weight variance ${weightCheck.variancePct}% exceeds 2.5% limit`;

        order.disputeFrozen = true;
        order.disputeReason = alertReason;
        await order.save();
        await freezeOrderEscrow(order._id);

        if (order.assignedManufacturer) {
          await User.findByIdAndUpdate(order.assignedManufacturer, {
            $inc: { trustScore: -5 },
          });
        }
      } else {
        order.dppActivated = true;
        order.currentStage = "delivered";
        order.status = "Delivered";
        order.stageHistory.push({
          stage: "delivered",
          title: "Buyer Unboxing & Seal Verified",
          note: `Seal ${order.sealCode} matched | Variance ${weightCheck.variancePct}% | DPP Activated`,
          photoUrl: storageUrl,
          actor: "system",
          updatedAt: serverTimestamp,
        });
        await order.save();
        await unlockTranche(order._id, 3, false);

        if (order.assignedManufacturer) {
          await User.findByIdAndUpdate(order.assignedManufacturer, {
            $min: { trustScore: 100 },
          });
        }
      }
    }

    return NextResponse.json(
      {
        message: redAlert ? `RED ALERT: ${alertReason}` : "Live QC proof vaulted with SHA-256",
        record,
        redAlert,
        alertReason,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Error in QC live upload:", error);
    return NextResponse.json({ error: "Failed to vault QC proof" }, { status: 500 });
  }
}
