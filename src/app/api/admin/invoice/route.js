import { NextResponse } from "next/server";
import crypto from "crypto";
import mongoose from "mongoose";
import connectDb from "@/lib/db";
import Quote from "@/models/quote.model";
import User from "@/models/user.model";
import Invoice from "@/models/invoice.model";
import { auth } from "@/auth";
import { requireAdmin } from "@/lib/adminAuth";
import { fail, handleError } from "@/lib/apiError";
import { getCompany } from "@/lib/company";
import { generateSupplyChainPdf } from "@/lib/documentGenerator";
import { STATES, computeInvoice, financialYear, invoiceDraft, invoiceProblems } from "@/lib/invoice";
import { stageIndex } from "@/lib/trackingStages";

export const dynamic = "force-dynamic";

const summary = ({ _id, number, status, issuedAt, cancelledAt, cancelReason }) => ({ _id, number, status, issuedAt, cancelledAt, cancelReason });

async function view(order) {
  const [company, buyer, invoices] = await Promise.all([
    getCompany(),
    order.userId ? User.findById(order.userId).select("companyName kycDocs.gstin kycDocs.address").lean() : null,
    Invoice.find({ orderId: order._id }).sort({ issuedAt: -1 }).lean(),
  ]);
  return {
    draft: invoiceDraft(order, { buyer, seller: company }),
    company: { name: company.name, address: company.address, gstin: company.gstin, stateCode: company.stateCode, lut: company.lut },
    invoices: invoices.map(summary),
  };
}

export async function GET(req) {
  try {
    const denied = await requireAdmin();
    if (denied) return denied;
    const orderId = new URL(req.url).searchParams.get("orderId");
    if (!mongoose.isValidObjectId(orderId)) return fail("Valid order required.");
    await connectDb();
    const order = await Quote.findById(orderId).lean();
    if (!order) return fail("Order not found.", 404);
    return NextResponse.json(await view(order));
  } catch (error) {
    return handleError(error, "Invoice load");
  }
}

const str = (v, max) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const number = (v) => (v === "" || v === null || v === undefined ? null : Number(v));

const readDraft = (body) => {
  const lines = (Array.isArray(body.lines) ? body.lines : []).slice(0, 60).map((l) => ({
    description: str(l?.description, 200), hsn: str(l?.hsn, 8), quantity: number(l?.quantity), unit: str(l?.unit, 8).toUpperCase(), rate: number(l?.rate), gstRate: number(l?.gstRate),
  }));
  const bad = (v, max) => v !== null && !(Number.isFinite(v) && v >= 0 && v <= max);
  if (!lines.length) return { error: "Add at least one line." };
  if (lines.some((l) => bad(l.quantity, 1e7) || bad(l.rate, 1e8) || bad(l.gstRate, 40))) return { error: "Check the quantity, price and GST rate. GST must be 0 to 40%." };
  const b = body.buyer || {};
  return {
    draft: {
      lines,
      buyer: {
        name: str(b.name, 200), contact: str(b.contact, 120), gstin: str(b.gstin, 40).toUpperCase(), address: str(b.address, 500),
        stateCode: Object.hasOwn(STATES, String(b.stateCode)) ? String(b.stateCode) : "", shipTo: str(b.shipTo, 500),
      },
    },
  };
};

// PATCH { orderId, action: "save" | "issue" | "cancel", ... }
export async function PATCH(req) {
  try {
    const denied = await requireAdmin();
    if (denied) return denied;
    const body = await req.json();
    const { orderId, action } = body;
    if (!mongoose.isValidObjectId(orderId)) return fail("Valid order required.");
    await connectDb();
    const order = await Quote.findById(orderId).lean();
    if (!order) return fail("Order not found.", 404);

    if (action === "cancel") {
      const reason = str(body.reason, 300);
      if (!reason) return fail("Write why you are cancelling this invoice.");
      const cancelled = await Invoice.findOneAndUpdate({ orderId, status: "ISSUED" }, { $set: { status: "CANCELLED", cancelledAt: new Date(), cancelReason: reason } }, { returnDocument: "after" });
      if (!cancelled) return fail("There is no invoice to cancel.", 409);
      await Quote.updateOne({ _id: orderId }, { $set: { invoiceNumber: "" } });
      return NextResponse.json({ message: `Invoice ${cancelled.number} cancelled`, ...(await view(order)) });
    }
    if (!["save", "issue"].includes(action)) return fail("Unsupported action.");

    if (order.status === "Rejected") return fail("This order was rejected.", 409);
    if (await Invoice.exists({ orderId, status: "ISSUED" })) return fail("The invoice is already issued. Cancel it first to make changes.", 409);
    const { draft, error } = readDraft(body);
    if (error) return fail(error);

    const company = await getCompany();
    const totals = computeInvoice({ lines: draft.lines, sellerState: company.stateCode, buyerState: draft.buyer.stateCode });
    const rates = [...new Set(draft.lines.map((l) => l.gstRate))];
    // The invoice total is the price of the order, so the two can never disagree.
    const set = { invoiceDraft: draft, ...(totals.complete ? { totalOrderValue: totals.total, gstRatePct: rates.length === 1 ? rates[0] : null } : {}) };

    if (action === "issue") {
      if (stageIndex(order.currentStage || "order_received") < stageIndex("packed")) return fail("Issue the tax invoice when the goods are packed. Until then, use the proforma.", 409);
      const problems = invoiceProblems(draft, company);
      if (problems.length) return fail(problems.join(" "), 400, { problems });
    }
    await Quote.updateOne({ _id: orderId }, { $set: set });
    if (action === "save") return NextResponse.json({ message: "Invoice details saved", ...(await view({ ...order, ...set })) });

    const session = await auth();
    await Quote.ensureOrderCodes([order]);
    await Invoice.init(); // the unique indexes below guard the numbering
    const issuedAt = new Date();
    const fy = financialYear(issuedAt);
    let invoice;
    for (let attempt = 0; !invoice; attempt++) {
      const last = await Invoice.findOne({ fy }).sort({ seq: -1 }).select("seq").lean();
      const seq = (last?.seq || 0) + 1;
      const no = `KLX/${fy}/${String(seq).padStart(4, "0")}`;
      const data = {
        number: no, date: issuedAt, orderCode: order.buyerOrderCode, trackingCode: order.trackingCode,
        courier: order.carrierDetails?.carrierName || "", awb: order.carrierDetails?.trackingNumber || "",
        seller: company, buyer: draft.buyer, lines: draft.lines, totals,
      };
      const pdf = Buffer.from(await generateSupplyChainPdf("tax_invoice", order, { company, invoice: data }));
      try {
        invoice = await Invoice.create({ orderId, number: no, fy, seq, issuedAt, issuedBy: session.user.id, data, pdf, sha256: crypto.createHash("sha256").update(pdf).digest("hex") });
      } catch (err) {
        if (err.code !== 11000) throw err;
        if (await Invoice.exists({ orderId, status: "ISSUED" })) return fail("The invoice was just issued. Please refresh.", 409);
        if (attempt >= 5) throw err; // another invoice took this number: try the next one
      }
    }
    await Quote.updateOne({ _id: orderId }, { $set: { invoiceNumber: invoice.number } });
    return NextResponse.json({ message: `Tax invoice ${invoice.number} issued`, ...(await view({ ...order, ...set })) }, { status: 201 });
  } catch (error) {
    return handleError(error, "Invoice");
  }
}
