import { NextResponse } from "next/server";
import mongoose from "mongoose";
import connectDb from "@/lib/db";
import Quote from "@/models/quote.model";
import "@/models/product.model";
import "@/models/user.model";
import { requireAdmin } from "@/lib/adminAuth";
import { escapeHtml, getSiteUrl, sendMail, simpleEmail } from "@/lib/mailer";
import { SALES_STATUSES } from "@/lib/trackingStages";

const populate = (query) => query.populate("userId", "firstName lastName email kycStatus").populate("items.productId", "name images price discountPrice");

export async function GET() {
  try {
    const denied = await requireAdmin();
    if (denied) return denied;
    await connectDb();
    const quotes = await populate(Quote.find().sort({ createdAt: -1 }).select("-stageHistory -geoEvents -sealCode -invoiceDraft")).lean();
    return NextResponse.json({ quotes }, { status: 200 });
  } catch (error) {
    console.error("Failed to fetch quotes:", error);
    return NextResponse.json({ message: "Failed to fetch quotes" }, { status: 500 });
  }
}

// PATCH { id, status?, adminNotes?, formalQuoteUrl?, price?, gstRatePct? }
// Sending a price = status "Quoted" with `price` (what the buyer pays, GST included).
export async function PATCH(req) {
  try {
    const denied = await requireAdmin();
    if (denied) return denied;

    const { id, status, adminNotes, formalQuoteUrl, price, gstRatePct } = await req.json();
    if (!mongoose.isValidObjectId(id)) return NextResponse.json({ message: "Quote ID required" }, { status: 400 });

    // Sales statuses only: production statuses are driven by the Production board.
    if (status !== undefined && !SALES_STATUSES.includes(status)) return NextResponse.json({ message: "Invalid status" }, { status: 400 });

    await connectDb();
    const order = await Quote.findById(id);
    if (!order) return NextResponse.json({ message: "Quote not found" }, { status: 404 });

    const started = !!order.poAcceptedAt || (order.currentStage && order.currentStage !== "order_received");
    if (started && (status !== undefined || price !== undefined)) {
      return NextResponse.json({ message: "This order is already in production. Manage it from Running Orders." }, { status: 409 });
    }

    if (price !== undefined) {
      const total = Math.round(Number(price) * 100) / 100;
      const gst = gstRatePct === "" || gstRatePct === null || gstRatePct === undefined ? null : Number(gstRatePct);
      if (!(total > 0 && total <= 1e10)) return NextResponse.json({ message: "Enter the total price." }, { status: 400 });
      if (gst !== null && !(gst >= 0 && gst <= 40)) return NextResponse.json({ message: "GST must be 0 to 40%." }, { status: 400 });
      if (order.invoiceNumber) return NextResponse.json({ message: "The tax invoice is already issued. Cancel it first." }, { status: 409 });
      // Prices typed for the invoice belong to the old total.
      if (order.totalOrderValue !== total || order.gstRatePct !== gst) order.invoiceDraft = null;
      order.totalOrderValue = total;
      order.gstRatePct = gst;
    }
    if (status !== undefined) order.status = status;
    if (typeof adminNotes === "string") order.adminNotes = adminNotes.trim().slice(0, 2000);
    if (typeof formalQuoteUrl === "string") order.formalQuoteUrl = formalQuoteUrl.trim().slice(0, 500);
    await order.save();

    let emailed;
    if (status === "Quoted" && price !== undefined && order.customerDetails?.email) {
      const items = order.items.map((i) => `${i.quantity} × ${i.productName}`).join(", ");
      const mail = await sendMail({
        to: order.customerDetails.email,
        subject: `Your price is ready: ${order.trackingCode || "KrisluxECO order"}`,
        html: simpleEmail({
          title: "Your price is ready",
          body: `Hello ${escapeHtml(order.customerDetails.contactPerson)},<br/><br/>${escapeHtml(items)}<br/><strong>Total: ₹${order.totalOrderValue.toLocaleString("en-IN")}</strong> including GST.${order.adminNotes ? `<br/><br/>${escapeHtml(order.adminNotes)}` : ""}<br/><br/>Reply to this email or message us to confirm your order.`,
          href: `${getSiteUrl(req)}/user/profile?tab=orders`,
          label: "SEE MY ORDER",
        }),
      });
      emailed = mail.sent;
    }

    const updated = await populate(Quote.findById(id).select("-stageHistory -geoEvents -sealCode -invoiceDraft")).lean();
    return NextResponse.json({ success: true, quote: updated, emailed }, { status: 200 });
  } catch (error) {
    console.error("Failed to update quote:", error);
    return NextResponse.json({ message: "Failed to update quote" }, { status: 500 });
  }
}
