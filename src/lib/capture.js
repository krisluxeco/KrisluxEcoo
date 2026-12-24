import crypto from "crypto";
import QcMediaVault from "@/models/qcMediaVault.model";
import { RuleError, text } from "@/lib/supplyChain";
import { parseCoords } from "@/lib/hubs";
import { MAX_UPLOAD_BYTES, sniffType, storeFile } from "@/lib/mediaStore";
import { istStamp, watermarkPhoto } from "@/lib/watermark";

// Live-capture sessions. The server signs a short-lived, single-use session when
// the camera opens; an upload without one is refused. This blocks old files and
// re-used uploads. (A browser cannot give absolute proof that pixels came from
// a real camera, which is why GPS, seal, weight and admin review also apply.)

const TTL_MS = 10 * 60 * 1000;
const sign = (body) => crypto.createHmac("sha256", process.env.AUTH_SECRET).update(`capture:${body}`).digest("base64url");

export const openCaptureSession = ({ orderId, stage, actorId }) => {
  const body = Buffer.from(
    JSON.stringify({ o: String(orderId), s: stage, a: String(actorId), t: Date.now(), n: crypto.randomUUID() })
  ).toString("base64url");
  return { captureToken: `${body}.${sign(body)}`, serverTime: Date.now(), expiresInMs: TTL_MS };
};

const readSession = (token, { orderId, stage, actorId }) => {
  const bad = new RuleError("The live camera session has expired. Please capture again.", 400);
  const [body, mac] = String(token || "").split(".");
  if (!body || !mac) throw new RuleError("Gallery uploads are blocked. Use the live camera.", 400);
  const expected = Buffer.from(sign(body));
  const given = Buffer.from(mac);
  if (expected.length !== given.length || !crypto.timingSafeEqual(expected, given)) throw bad;
  const p = JSON.parse(Buffer.from(body, "base64url").toString());
  if (p.o !== String(orderId) || p.s !== stage || p.a !== String(actorId) || Date.now() - p.t > TTL_MS) throw bad;
  return p.n;
};

/** Reads and validates the capture form. `needs` = { weight, seal, video, receiver }. */
export async function readCapture(form, { orderId, stage, actorId, needs = {} }) {
  const nonce = readSession(form.get("captureToken"), { orderId, stage, actorId });
  const file = form.get("file");
  if (!file || typeof file !== "object" || !file.size) throw new RuleError("Capture a live photo or video first.", 400);
  if (file.size > MAX_UPLOAD_BYTES) throw new RuleError("The recording is too large. Record a shorter video.", 413);

  const gps = parseCoords(form.get("gpsLat"), form.get("gpsLng"));
  if (!gps) throw new RuleError("Location is required. Turn on GPS, allow location access and try again.", 400);

  const weightKg = Number(form.get("recordedWeightKg"));
  if (needs.weight && !(weightKg > 0 && weightKg <= 100000)) throw new RuleError("Enter the weight shown on the scale, in kg.", 400);
  const seal = text(form.get("scannedSealCode"), 60).toUpperCase();
  if (needs.seal && !seal) throw new RuleError("Scan or enter the seal code on the carton.", 400);

  const receivedBy = text(form.get("receivedBy"), 80);
  if (needs.receiver && receivedBy.length < 2) throw new RuleError("Enter the name of the person who received the cartons.", 400);

  const buffer = Buffer.from(await file.arrayBuffer());
  const type = sniffType(buffer);
  const isVideo = !!type?.mime.startsWith("video/");
  if (!type || (!isVideo && !type.mime.startsWith("image/"))) throw new RuleError("Unsupported file. Use the live camera.", 400);
  if (needs.video && !isVideo) throw new RuleError("A live unboxing video is required.", 400);

  return {
    nonce, buffer, type, isVideo, gps, seal, receivedBy,
    gpsAccuracyM: Number(form.get("gpsAccuracy")) || null,
    weightKg: weightKg > 0 ? weightKg : null,
    notes: text(form.get("notes"), 500),
  };
}

/** Watermarks, hashes and stores the evidence. The hash is of the exact stored file. */
export async function vaultCapture(c, { order, stage, actorRole, userId, reference }) {
  if (await QcMediaVault.exists({ captureNonce: c.nonce })) throw new RuleError("This capture was already submitted.");
  const now = new Date();
  let bytes = c.buffer;
  let ext = c.type.ext;
  if (!c.isVideo) {
    try {
      bytes = await watermarkPhoto(c.buffer, [
        `KRISLUXECO VERIFIED | ${istStamp(now)}`,
        `GPS ${c.gps.lat.toFixed(5)}, ${c.gps.lng.toFixed(5)} | ${reference}`,
      ]);
    } catch (err) {
      console.error("Watermark failed:", err);
      throw new RuleError("The photo could not be read. Please capture it again.", 400);
    }
    ext = "jpg";
  }
  let stored;
  try {
    stored = await storeFile(bytes, { folder: "qc-vault", ext });
  } catch (err) {
    console.error("QC vault storage failed:", err);
    throw new RuleError("The evidence could not be saved. Nothing was changed. Please try again.", 502);
  }
  try {
    return await QcMediaVault.create({
      orderId: order._id,
      uploadedBy: userId || undefined,
      actorRole,
      checkpointStage: stage,
      mediaType: c.isVideo ? "VIDEO" : "PHOTO",
      storageUrl: stored.url,
      sha256Checksum: crypto.createHash("sha256").update(bytes).digest("hex"),
      gpsLat: c.gps.lat,
      gpsLng: c.gps.lng,
      gpsAccuracyM: c.gpsAccuracyM,
      serverTimestamp: now,
      recordedWeightKg: c.weightKg,
      scannedSealCode: c.seal,
      captureNonce: c.nonce,
      notes: c.notes,
    });
  } catch (err) {
    if (err.code === 11000) throw new RuleError("This capture was already submitted.");
    throw err;
  }
}
