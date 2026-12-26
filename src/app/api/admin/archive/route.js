import { NextResponse } from "next/server";
import connectDb from "@/lib/db";
import Quote from "@/models/quote.model";
import QcMediaVault from "@/models/qcMediaVault.model";
import { requireAdmin } from "@/lib/adminAuth";
import { handleError } from "@/lib/apiError";
import { COMPLETED, archiveFiles, unpaidOrders } from "@/lib/orderArchive";
import { buyerCompany } from "@/lib/orderRules";

export const dynamic = "force-dynamic";

// GET: completed orders, newest first.
export async function GET() {
  try {
    const denied = await requireAdmin();
    if (denied) return denied;
    await connectDb();
    const orders = await Quote.find(COMPLETED)
      .select("buyerOrderCode trackingCode customerDetails items.productName items.quantity invoiceNumber deliveredAt buyerVerifiedAt updatedAt stageHistory archive")
      .sort({ deliveredAt: -1, _id: -1 })
      .lean();
    const ids = orders.map((o) => o._id);
    const [unpaid, evidence] = await Promise.all([unpaidOrders(ids), QcMediaVault.find({ orderId: { $in: ids } }).select("orderId storageUrl checkpointStage").lean()]);
    const byOrder = {};
    for (const m of evidence) (byOrder[m.orderId] ||= []).push(m);
    return NextResponse.json({
      orders: orders.filter((o) => !unpaid.has(String(o._id))).map((o) => ({
        _id: o._id,
        code: o.buyerOrderCode || o.trackingCode,
        customer: buyerCompany(o.customerDetails) || o.customerDetails?.contactPerson || "",
        contact: o.customerDetails?.email || "",
        items: o.items.map((i) => `${i.quantity} × ${i.productName}`).join(", "),
        invoiceNumber: o.invoiceNumber || "",
        completedAt: o.buyerVerifiedAt || o.deliveredAt || o.updatedAt,
        files: archiveFiles(o, byOrder[o._id] || []).length,
        downloadedAt: o.archive?.downloadedAt || null,
        deletedAt: o.archive?.deletedAt || null,
        deletedFiles: o.archive?.deletedFiles || 0,
      })),
      waitingForPayment: unpaid.size,
    });
  } catch (err) {
    return handleError(err, "Completed orders");
  }
}
