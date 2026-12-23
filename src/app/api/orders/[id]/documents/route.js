import { NextResponse } from "next/server";
import mongoose from "mongoose";
import Quote from "@/models/quote.model";
import User from "@/models/user.model";
import Invoice from "@/models/invoice.model";
import QcMediaVault from "@/models/qcMediaVault.model";
import { requireApprovedSupplyChainUser } from "@/lib/kycGuard";
import { BUYER_ROLES, VENDOR_ROLES } from "@/lib/roles";
import { getTranches } from "@/lib/escrowEngine";
import { DOCUMENT_TYPES, buildEwayBillPayload, generateSupplyChainPdf } from "@/lib/documentGenerator";
import { fail, handleError } from "@/lib/apiError";
import { getCompany } from "@/lib/company";
import { invoiceDraft } from "@/lib/invoice";

export const dynamic = "force-dynamic";

// Blind shipping: each party can only fetch its own documents for its own orders.
const VENDOR_DOCS = ["vendor_po", "vendor_invoice", "seal_label"];
const BUYER_DOCS = ["buyer_invoice", "packing_list", "dpp_label"];

export async function GET(req, { params }) {
  try {
    const { user, error, status, code } = await requireApprovedSupplyChainUser();
    if (error) return fail(error, status, { code });
    const { id } = await params;
    const type = new URL(req.url).searchParams.get("type");
    if (!mongoose.isValidObjectId(id)) return fail("Order not found.", 404);

    let scope = {};
    if (user.role !== "admin") {
      if (VENDOR_ROLES.includes(user.role) && VENDOR_DOCS.includes(type)) scope = { assignedManufacturer: user._id };
      else if (BUYER_ROLES.includes(user.role) && BUYER_DOCS.includes(type)) scope = { userId: user._id };
      else return fail("You do not have access to this document.", 403);
    } else if (type !== "eway_bill" && !DOCUMENT_TYPES.includes(type)) return fail("Unknown document.");

    const order = await Quote.findOne({ _id: id, ...scope }).lean();
    if (!order) return fail("Order not found.", 404);
    await Quote.ensureOrderCodes([order]);

    if (["buyer_invoice", "eway_bill"].includes(type) && !(order.totalOrderValue > 0)) return fail("The order value has not been set yet.", 409);
    if (type === "dpp_label" && !order.dppActivated) return fail("The passport is created after delivery is verified.", 409);

    const fileName = (ref, name) => `${ref}-${name}`.replace(/[^A-Za-z0-9-]+/g, "-");
    const send = (bytes, name) =>
      new Response(bytes, {
        headers: { "Content-Type": "application/pdf", "Content-Disposition": `attachment; filename="${name}.pdf"`, "Cache-Control": "private, no-store" },
      });

    const isBuyerDoc = ["buyer_invoice", "eway_bill", "packing_list", "dispute_pdf"].includes(type);
    const invoice = isBuyerDoc ? await Invoice.findOne({ orderId: order._id, status: "ISSUED" }).select(type === "buyer_invoice" ? "+pdf" : "").lean() : null;
    // An issued invoice is always the saved original, never a new print.
    if (type === "buyer_invoice" && invoice) return send(Buffer.isBuffer(invoice.pdf) ? invoice.pdf : invoice.pdf.buffer, fileName(invoice.number, "tax-invoice"));

    const company = await getCompany();
    const account = isBuyerDoc && order.userId ? await User.findById(order.userId).select("companyName kycDocs.gstin kycDocs.address").lean() : null;
    const draft = isBuyerDoc ? invoice?.data || invoiceDraft(order, { buyer: account, seller: company }) : null;
    if (type === "eway_bill") return NextResponse.json(buildEwayBillPayload(order, { company, draft, invoice }));

    const needsEscrow = ["vendor_po", "vendor_invoice", "dispute_pdf"].includes(type);
    const needsVendor = ["vendor_po", "vendor_invoice", "dispute_pdf"].includes(type) && order.assignedManufacturer;
    const [escrow, vendor, qcMedia] = await Promise.all([
      needsEscrow && order.vendorOrderValue > 0 ? getTranches(order._id) : [],
      needsVendor ? User.findById(order.assignedManufacturer).select("companyName maskedCode workshopDetails kycDocs.gstin kycDocs.address").lean() : null,
      type === "dispute_pdf" ? QcMediaVault.find({ orderId: order._id }).sort({ serverTimestamp: 1 }).lean() : [],
    ]);
    const bytes = await generateSupplyChainPdf(type === "buyer_invoice" ? "proforma" : type, order, { escrow, vendor, qcMedia, req, company, draft, invoiceNumber: invoice?.number || "" });
    const ref = VENDOR_DOCS.includes(type) ? order.manufacturerPoCode : order.buyerOrderCode;
    const name = { vendor_po: "purchase-order", vendor_invoice: "payment-statement", buyer_invoice: "proforma" }[type] || type.replace(/_/g, "-");
    return send(bytes, fileName(ref, name));
  } catch (error) {
    return handleError(error, "Document");
  }
}
