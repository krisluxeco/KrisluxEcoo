import { NextResponse } from "next/server";
import connectDb from "@/lib/db";
import Quote from "@/models/quote.model";
import QcMediaVault from "@/models/qcMediaVault.model";
import EscrowLedger from "@/models/escrowLedger.model";
import { auth } from "@/auth";
import { generateSupplyChainPdf, buildEwayBillPayload } from "@/lib/documentGenerator";

export const dynamic = "force-dynamic";

export async function GET(req, { params }) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const type = new URL(req.url).searchParams.get("type") || "buyer_invoice";

    await connectDb();
    const order = await Quote.findById(id).lean();
    if (!order) return NextResponse.json({ error: "Order not found" }, { status: 404 });

    const role = session.user.role;
    // Blind-shipping access control:
    // - Manufacturers may only download vendor_po
    // - Buyers/users may only download buyer_invoice
    // - Admin may download vendor_po, buyer_invoice, eway_bill, dispute_pdf
    if (["manufacturer", "exporter", "trader"].includes(role) && type !== "vendor_po") {
      return NextResponse.json({ error: "Access denied for buyer documents" }, { status: 403 });
    }
    if (["user", "buyer"].includes(role) && type !== "buyer_invoice") {
      return NextResponse.json({ error: "Access denied for vendor/internal documents" }, { status: 403 });
    }

    if (type === "eway_bill") {
      return NextResponse.json(buildEwayBillPayload(order));
    }

    const [qcMedia, escrow] =
      type === "dispute_pdf"
        ? await Promise.all([
            QcMediaVault.find({ orderId: order._id }).sort({ serverTimestamp: 1 }).lean(),
            EscrowLedger.find({ orderId: order._id }).sort({ trancheNumber: 1 }).lean(),
          ])
        : [[], []];

    const pdfBytes = generateSupplyChainPdf({ type, order, qcMedia, escrow });
    const filename =
      type === "vendor_po"
        ? `${order.manufacturerPoCode || order.trackingCode}.pdf`
        : type === "dispute_pdf"
        ? `DISPUTE-${order.trackingCode}.pdf`
        : `${order.buyerOrderCode || order.trackingCode}.pdf`;

    return new Response(pdfBytes, {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  } catch (error) {
    console.error("Error generating document:", error);
    return NextResponse.json({ error: "Failed to generate document" }, { status: 500 });
  }
}
