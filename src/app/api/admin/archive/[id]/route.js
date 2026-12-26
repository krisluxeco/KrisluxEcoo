import { NextResponse } from "next/server";
import mongoose from "mongoose";
import connectDb from "@/lib/db";
import Quote from "@/models/quote.model";
import { requireAdmin } from "@/lib/adminAuth";
import { fail, handleError } from "@/lib/apiError";
import { getTranches } from "@/lib/escrowEngine";
import { archiveDocuments, archiveSummary, completedOrder, deleteFiles } from "@/lib/orderArchive";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const open = async (params) => {
  const denied = await requireAdmin();
  if (denied) return { denied };
  const { id } = await params;
  if (!mongoose.isValidObjectId(id)) return { denied: fail("Order not found.", 404) };
  await connectDb();
  return completedOrder(id);
};

// GET: what goes into the ZIP. The browser fetches the files itself, because the hosting limits the size of our answers.
export async function GET(req, { params }) {
  try {
    const { denied, order, files } = await open(params);
    if (denied) return denied;
    await Quote.ensureOrderCodes([order]);
    return NextResponse.json({
      name: String(order.buyerOrderCode).replace(/[^A-Za-z0-9-]+/g, "-"),
      files,
      documents: archiveDocuments(order),
      summary: archiveSummary(order, await getTranches(order._id)),
    });
  } catch (err) {
    return handleError(err, "Order export");
  }
}

// PATCH { files }: the browser has saved a ZIP with this many photos and videos. Unlocks Delete.
export async function PATCH(req, { params }) {
  try {
    const { denied, order, files } = await open(params);
    if (denied) return denied;
    const body = await req.json();
    if (body.files !== files.length) return fail("This order changed during the download. Please download it again.", 409);
    await Quote.updateOne({ _id: order._id }, { $set: { "archive.downloadedAt": new Date(), "archive.downloadedFiles": files.length } });
    return NextResponse.json({ message: "Download recorded." });
  } catch (err) {
    return handleError(err, "Order export record");
  }
}

// DELETE: removes the photos and videos. Only after a download.
export async function DELETE(req, { params }) {
  try {
    const { denied, order, files } = await open(params);
    if (denied) return denied;
    if (!order.archive?.downloadedAt) return fail("Download this order first, then delete its files.", 409);
    if (!files.length) return fail("This order has no photos or videos to delete.", 409);
    if (order.archive.downloadedFiles !== files.length) return fail("This order has new files since your download. Please download it again.", 409);
    const removed = await deleteFiles({ order, files });
    return NextResponse.json({ message: `${removed} files deleted. The order record and invoice are kept.` });
  } catch (err) {
    return handleError(err, "Order file deletion");
  }
}
