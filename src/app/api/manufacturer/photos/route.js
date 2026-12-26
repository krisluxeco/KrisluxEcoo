import { NextResponse } from "next/server";
import mongoose from "mongoose";
import sharp from "sharp";
import Quote from "@/models/quote.model";
import { storeFile } from "@/lib/mediaStore";
import { requireManufacturerOrAdmin } from "@/lib/manufacturerAuth";
import { getTranches } from "@/lib/escrowEngine";
import { fail, handleError } from "@/lib/apiError";
import { vendorView } from "@/lib/supplyChain";
import { checkPhotos, entryPhotos } from "@/lib/progressPhotos";
import { photoTicket, ticketValid } from "@/lib/photoTicket";
import { MANUFACTURER_LAST_STAGE, STAGE_ORDER, stageIndex } from "@/lib/trackingStages";

const MAX_PHOTO_BYTES = 4 * 1024 * 1024;
const CLOSED = STAGE_ORDER.slice(stageIndex(MANUFACTURER_LAST_STAGE) + 1); // dispatched and later

/** The workshop's own order, while its photos may still change. */
async function openOrder(quoteId) {
  const { user, error, status, code } = await requireManufacturerOrAdmin();
  if (error) return { res: fail(error, status, { code }) };
  if (user.role === "admin") return { res: fail("Admin preview is read-only. Use Running Orders.", 403) };
  if (!mongoose.isValidObjectId(quoteId)) return { res: fail("Valid order required.") };
  const order = await Quote.findOne({ _id: quoteId, assignedManufacturer: user._id, status: { $ne: "Rejected" } });
  if (!order) return { res: fail("Work order not found.", 404) };
  if (order.disputeFrozen) return { res: fail("This order is under review. Please wait for KrisluxECO.", 409) };
  if (CLOSED.includes(order.currentStage)) return { res: fail("This order has been dispatched, so its photos can no longer be changed.", 409) };
  return { user, order };
}

// POST: stores one photo. It is not shown anywhere until a step is sent or edited with it.
export async function POST(req) {
  try {
    const form = await req.formData();
    const { res, order } = await openOrder(form.get("quoteId"));
    if (res) return res;

    const photo = form.get("photo");
    if (!photo || typeof photo !== "object" || !photo.size) return fail("Choose a photo first.");
    if (!photo.type?.startsWith("image/")) return fail("Progress photo must be an image.");
    if (photo.size > MAX_PHOTO_BYTES) return fail("Photo must be smaller than 4 MB.");
    let clean;
    try {
      // Customers see this photo. Re-encoding removes EXIF data such as the workshop's GPS.
      clean = await sharp(Buffer.from(await photo.arrayBuffer())).rotate().resize({ width: 1600, height: 1600, fit: "inside", withoutEnlargement: true }).jpeg({ quality: 85 }).toBuffer();
    } catch (err) {
      console.error("Progress photo could not be processed:", err);
      return fail("This photo could not be read. Try a JPG or PNG.");
    }
    let url;
    try {
      url = (await storeFile(clean, { folder: "progress", ext: "jpg" })).url;
    } catch (err) {
      console.error("Progress photo storage failed:", err);
      return fail("Photo upload failed. Please try again.", 502);
    }
    return NextResponse.json({ url, ticket: photoTicket(order._id, url) }, { status: 201 });
  } catch (err) {
    return handleError(err, "Progress photo upload");
  }
}

// PUT: corrects the photos of a step that was already sent.
export async function PUT(req) {
  try {
    const { quoteId, entryId, photos: list } = await req.json();
    const { res, user, order } = await openOrder(quoteId);
    if (res) return res;

    const entry = mongoose.isValidObjectId(entryId) ? order.stageHistory.id(entryId) : null;
    const current = entryPhotos(entry);
    if (!entry || entry.actor !== "manufacturer" || !current.length) return fail("These photos cannot be changed.", 404);

    const kept = new Set(current.map((p) => p.url));
    const { error, photos } = checkPhotos(list, order.items, (p) => kept.has(p.url) || ticketValid(order._id, p.url, p.ticket));
    if (error) return fail(error);

    const now = new Date();
    const removed = current.filter((p) => !photos.some((x) => x.url === p.url)).map((p) => ({ url: p.url, name: p.name || "", at: now }));
    const updated = await Quote.findOneAndUpdate(
      {
        _id: order._id,
        assignedManufacturer: user._id,
        disputeFrozen: { $ne: true },
        currentStage: { $nin: CLOSED },
        stageHistory: { $elemMatch: { _id: entry._id, photoUrl: entry.photoUrl } },
      },
      {
        $set: { "stageHistory.$.photos": photos, "stageHistory.$.photoUrl": photos[0].url },
        // The admin keeps the old photos in case of a dispute.
        ...(removed.length ? { $push: { "stageHistory.$.removedPhotos": { $each: removed } } } : {}),
      },
      { returnDocument: "after" }
    );
    if (!updated) return fail("This order was just updated. Please refresh and try again.", 409);
    return NextResponse.json({ success: true, message: "Photos updated.", order: vendorView(updated.toObject(), await getTranches(updated._id)) });
  } catch (err) {
    return handleError(err, "Progress photo edit");
  }
}
