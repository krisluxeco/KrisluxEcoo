import { jsPDF } from "jspdf";
import QRCode from "qrcode";
import { getSiteUrl } from "@/lib/mailer";
import { EXPORT_STATE, amountInWords, computeInvoice, stateLabel } from "@/lib/invoice";
import { LOGO_JPEG } from "@/lib/logoData";
import { vendorRequirements, buyerCompany } from "@/lib/orderRules";
import { historyTitle } from "@/lib/trackingStages";

const IST = { timeZone: "Asia/Kolkata" };
const fmtDate = (d) => (d ? new Date(d).toLocaleDateString("en-IN", { ...IST, day: "2-digit", month: "short", year: "numeric" }) : "-");
const fmtTime = (d) =>
  d ? new Date(d).toLocaleString("en-IN", { ...IST, day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) + " IST" : "-";
const money = (n) => (Number(n) || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const price = (n) => Number(n).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 4 });

const INK = [28, 28, 26];
const MUTED = [107, 101, 96];
const GREEN = [74, 103, 65];
const RULE = [225, 217, 204];
const TINT = [247, 243, 236];
const RED = [180, 30, 30];

// The built-in PDF font covers Latin text only.
const latin = (v) => String(v ?? "").replace(/[–—]/g, "-").replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/₹/g, "INR ").replace(/[^\x20-\x7E\xA0-\xFF\n]/g, "?");

function pdf(company) {
  const doc = new jsPDF({ unit: "pt", format: "a4", compress: true });
  const X = 40;
  const W = 515;
  const BOTTOM = 785;
  let y = 40;
  let label = "";
  const font = (size, bold, color = INK) => doc.setFont("helvetica", bold ? "bold" : "normal").setFontSize(size).setTextColor(...color);
  const split = (v, w, size, bold) => (font(size, bold), doc.splitTextToSize(latin(v), w));
  const room = (h) => {
    if (y + h > BOTTOM) {
      doc.addPage();
      y = 44;
      return true;
    }
    return false;
  };
  const line = (value, { size = 9.5, bold = false, color = INK, x = X, w = W } = {}) => {
    for (const r of split(value, w, size, bold)) {
      room(size + 4);
      font(size, bold, color);
      doc.text(r, x, y + size);
      y += size + 4;
    }
  };
  const gap = (n = 10) => (y += n);

  /** Logo and company on the left, document name and references on the right. */
  const head = (title, facts = [], note = "") => {
    label = [title, facts[0]?.[1]].filter(Boolean).join(" ");
    doc.addImage(LOGO_JPEG, "JPEG", X, y, 58, 43.5, undefined, "FAST");
    const left = X + 70;
    let ly = y;
    const put = (v, size, bold, color) => split(v, 215, size, bold).forEach((r) => { font(size, bold, color); doc.text(r, left, ly + size); ly += size + 3; });
    put(company.name, 12, true, INK);
    if (company.address) put(company.address, 8.5, false, MUTED);
    if (company.gstin) put(`GSTIN ${company.gstin}`, 8.5, false, MUTED);
    const contact = [company.phone, company.email].filter(Boolean).join("  |  ");
    if (contact) put(contact, 8.5, false, MUTED);

    let ry = y;
    split(title, 210, 15, true).forEach((r) => { font(15, true, GREEN); doc.text(r, X + W, ry + 14, { align: "right" }); ry += 18; });
    if (note) { font(8, false, MUTED); doc.text(note, X + W, ry + 8, { align: "right" }); ry += 13; }
    ry += 4;
    for (const [k, v] of facts.filter(([, val]) => val)) {
      font(8.5, false, MUTED);
      doc.text(latin(k), X + W - 118, ry + 8, { align: "right" });
      split(v, 112, 8.5, true).forEach((r) => { font(8.5, true); doc.text(r, X + W, ry + 8, { align: "right" }); ry += 12; });
    }
    y = Math.max(ly, ry, y + 46) + 10;
    doc.setDrawColor(...GREEN).setLineWidth(1.2).line(X, y, X + W, y).setLineWidth(0.6);
    y += 14;
  };

  /** Side-by-side text boxes: [[heading, [lines]], ...] */
  const boxes = (list) => {
    const w = (W - 12 * (list.length - 1)) / list.length;
    const prepared = list.map(([title, rows]) => [title, rows.filter(Boolean).flatMap((r, i) => split(r, w - 20, 9, i === 0).map((t) => [t, i === 0]))]);
    const h = Math.max(...prepared.map(([, r]) => r.length)) * 12.5 + 30;
    room(h);
    prepared.forEach(([title, rows], i) => {
      const bx = X + i * (w + 12);
      doc.setDrawColor(...RULE).rect(bx, y, w, h);
      font(8, true, GREEN);
      doc.text(title, bx + 10, y + 15);
      rows.forEach(([t, bold], n) => { font(9, bold); doc.text(t, bx + 10, y + 30 + n * 12.5); });
    });
    y += h + 14;
  };

  /** cols: [[label, width, align]]. The heading repeats on every page. */
  const table = (cols, rows, { size = 8.5, footer } = {}) => {
    const draw = (cells, { bold = false, fill } = {}) => {
      const wrapped = cells.map((c, i) => split(c, cols[i][1] - 10, size, bold));
      const h = Math.max(...wrapped.map((w) => w.length)) * (size + 3) + 9;
      if (room(h) && !fill) draw(cols.map((c) => c[0]), { bold: true, fill: true });
      if (fill) doc.setFillColor(...TINT).rect(X, y, W, h, "F");
      font(size, bold);
      let x = X;
      wrapped.forEach((w, i) => {
        const right = cols[i][2] === "right";
        doc.text(w, right ? x + cols[i][1] - 5 : x + 5, y + size + 4, right ? { align: "right" } : undefined);
        x += cols[i][1];
      });
      y += h;
      doc.setDrawColor(...RULE).line(X, y, X + W, y);
    };
    room(60);
    draw(cols.map((c) => c[0]), { bold: true, fill: true });
    rows.forEach((r) => draw(r));
    if (footer) draw(footer, { bold: true });
    y += 12;
  };

  /** Right-aligned totals block. */
  const totals = (rows) => {
    room(rows.length * 16 + 10);
    rows.forEach(([label, value, strong]) => {
      if (strong) doc.setFillColor(...TINT).rect(X + W - 245, y - 2, 245, 20, "F");
      font(strong ? 11 : 9, strong);
      doc.text(latin(label), X + W - 238, y + 11);
      doc.text(value, X + W - 5, y + 11, { align: "right" });
      y += strong ? 22 : 15;
    });
    y += 6;
  };

  const heading = (t) => { room(40); line(t, { size: 10.5, bold: true, color: GREEN }); gap(3); };

  const bytes = () => {
    const pages = doc.getNumberOfPages();
    for (let i = 1; i <= pages; i++) {
      doc.setPage(i);
      font(7.5, false, MUTED);
      doc.setDrawColor(...RULE).line(X, 806, X + W, 806);
      doc.text(latin(`${company.name}  |  ${label}`), X, 818);
      doc.text(`Page ${i} of ${pages}`, X + W, 818, { align: "right" });
    }
    return doc.output("arraybuffer");
  };
  return { doc, X, W, font, line, gap, head, boxes, table, totals, heading, room, bytes, getY: () => y, setY: (v) => (y = v) };
}

const buyerRows = (order) => {
  const c = order.customerDetails || {};
  const company = buyerCompany(c);
  return [company || c.contactPerson || "Buyer", company && c.contactPerson, c.address, c.gstNumber && `GSTIN ${c.gstNumber}`, [c.phone, c.email].filter(Boolean).join("  |  ")];
};
const vendorRows = (vendor) => [
  vendor?.companyName || vendor?.workshopDetails?.workshopName || "-", vendor?.maskedCode && `Partner code ${vendor.maskedCode}`, vendor?.kycDocs?.address, vendor?.kycDocs?.gstin && `GSTIN ${vendor.kycDocs.gstin}`,
];
const pieces = (order) => (order.items || []).reduce((n, i) => n + (i.quantity || 0), 0);
const itemTable = (p, order) =>
  p.table(
    [["#", 28], ["Product", 252], ["Material", 145], ["Quantity", 90, "right"]],
    (order.items || []).map((i, n) => [n + 1, [i.productName, i.dimensions].filter(Boolean).join(", "), i.material || "-", `${i.quantity} pcs`]),
    { footer: ["", "Total", "", `${pieces(order)} pcs`] }
  );

/** Tax invoice and proforma share one layout. `data` = { number, date, seller, buyer, lines, ref... } */
function drawInvoice(p, data, { tax }) {
  const { seller, buyer, lines } = data;
  const isExport = buyer.stateCode === EXPORT_STATE;
  const t = computeInvoice({ lines, sellerState: seller.stateCode, buyerState: buyer.stateCode });
  p.head(
    tax ? "TAX INVOICE" : "PROFORMA INVOICE",
    [[tax ? "Invoice no." : "Reference", data.number], ["Date", fmtDate(data.date)], ["Order", tax ? data.orderCode : ""], ["Tracking ID", data.trackingCode]],
    tax ? "Original for recipient" : ""
  );
  p.boxes([
    ["BILL TO", [buyer.name, buyer.contact, buyer.address, buyer.gstin ? `${isExport ? "Tax ID" : "GSTIN"} ${buyer.gstin}` : isExport ? "" : "GSTIN: Unregistered"]],
    ["SHIP TO", [buyer.name, buyer.shipTo || buyer.address, stateLabel(buyer.stateCode) && `Place of supply: ${stateLabel(buyer.stateCode)}`, data.courier && `Courier: ${data.courier}`, data.awb && `AWB: ${data.awb}`]],
  ]);
  p.table(
    [["#", 24], ["Description", 143], ["HSN", 52], ["Qty", 58, "right"], ["Price", 62, "right"], ["Taxable", 72, "right"], ["GST", 34, "right"], ["Amount", 70, "right"]],
    lines.map((l, i) => [
      i + 1, l.description, l.hsn || "-", `${l.quantity} ${l.unit || ""}`.trim(), l.rate === null ? "-" : price(l.rate),
      t.complete ? money(t.rows[i].taxable) : "-", l.gstRate === null ? "-" : `${l.gstRate}%`, t.complete ? money(t.rows[i].amount) : "-",
    ])
  );
  if (t.complete) {
    if (t.taxes.length > 1 && seller.stateCode && buyer.stateCode) {
      p.table(
        t.intra
          ? [["GST rate", 125], ["Taxable value", 130, "right"], ["CGST", 130, "right"], [t.half2, 130, "right"]]
          : [["GST rate", 175], ["Taxable value", 170, "right"], ["IGST", 170, "right"]],
        t.taxes.map((g) => [`${g.gstRate}%`, money(g.taxable), ...(t.intra ? [money(g.cgst), money(g.sgst)] : [money(g.igst)])])
      );
    }
    const one = t.taxes.length === 1 ? t.taxes[0].gstRate : null;
    // The split into CGST/SGST or IGST is only known once both states are.
    const known = seller.stateCode && buyer.stateCode;
    const pct = (n) => (one === null ? "" : ` ${n}%`);
    p.totals([
      ["Taxable value", money(t.taxable)],
      ...(!known ? [[`GST${pct(one)}`, money(t.igst)]] : t.intra ? [[`CGST${pct(one / 2)}`, money(t.cgst)], [`${t.half2}${pct(one / 2)}`, money(t.sgst)]] : [[`IGST${pct(one)}`, money(t.igst)]]),
      ...(t.roundOff ? [["Round off", money(t.roundOff)]] : []),
      ["Total (INR)", money(t.total), true],
    ]);
    p.line(`Amount in words: ${amountInWords(t.total)}`, { bold: true, size: 9 });
  } else {
    p.totals([["Total including GST (INR)", money(data.agreedTotal), true]]);
  }
  if (tax) p.line("Tax payable on reverse charge: No", { size: 8.5, color: MUTED });
  if (tax && isExport) {
    p.line(t.igst > 0 ? "SUPPLY MEANT FOR EXPORT ON PAYMENT OF INTEGRATED TAX" : `SUPPLY MEANT FOR EXPORT UNDER LETTER OF UNDERTAKING WITHOUT PAYMENT OF INTEGRATED TAX. LUT: ${seller.lut}`, { size: 8.5, bold: true });
  }
  p.gap(12);

  const b = seller.bank || {};
  p.room(100);
  const top = p.getY();
  if (b.accountNumber || b.upi) {
    p.line("PAYMENT DETAILS", { size: 8, bold: true, color: GREEN, w: 270 });
    [["Account name", b.accountName], ["Bank", b.bankName], ["Account no.", b.accountNumber], ["IFSC", b.ifsc], ["UPI", b.upi]].filter(([, v]) => v).forEach(([k, v]) => p.line(`${k}: ${v}`, { size: 9, w: 270 }));
  }
  const left = p.getY();
  if (tax) {
    p.font(9, true);
    p.doc.text(latin(`For ${seller.name}`), p.X + p.W, top + 9, { align: "right" });
    p.font(8.5, false, MUTED);
    p.doc.text("Authorised signatory", p.X + p.W, top + 72, { align: "right" });
    p.doc.setDrawColor(...RULE).line(p.X + p.W - 160, top + 60, p.X + p.W, top + 60);
  }
  p.setY(Math.max(left, tax ? top + 84 : top) + 6);
  if (!tax) p.line("This is a proforma for your reference. It is not a tax invoice and cannot be used to claim input tax credit.", { size: 8, color: MUTED });
}

const builders = {
  vendor_po(p, order, { escrow, vendor }) {
    p.head("PURCHASE ORDER", [["PO no.", order.manufacturerPoCode], ["Date", fmtDate(order.createdAt)], ["Dispatch by", order.slaDispatchDeadline ? fmtDate(order.slaDispatchDeadline) : `${order.slaDays || 14} days after you accept`], ["Accepted", order.poAcceptedAt ? fmtDate(order.poAcceptedAt) : ""]]);
    p.boxes([["MANUFACTURER", vendorRows(vendor)], ["DELIVER THROUGH", ["KrisluxECO", "KrisluxECO arranges pickup and delivery. Send all questions about this order to KrisluxECO."]]]);
    itemTable(p, order);
    const { note } = vendorRequirements(order);
    if (note) {
      p.heading("Requirements");
      p.line(note, { size: 9 });
      p.gap();
    }
    if (order.vendorOrderValue > 0) {
      p.heading("Payment");
      p.table([["When", 325], ["Share", 70, "right"], ["Amount (INR)", 120, "right"]], escrow.filter((t) => t.percentage > 0).map((t) => [t.label, `${t.percentage}%`, money(t.amount)]), { footer: ["Total payable to you", "100%", money(order.vendorOrderValue)] });
    }
    p.line("Before dispatch, record the live quality check with weight and seal. Goods leave only after KrisluxECO approves it.", { size: 8.5, color: MUTED });
  },
  vendor_invoice(p, order, { escrow, vendor }) {
    p.head("PAYMENT STATEMENT", [["PO no.", order.manufacturerPoCode], ["Statement date", fmtDate(new Date())]]);
    p.boxes([["MANUFACTURER", vendorRows(vendor)]]);
    itemTable(p, order);
    p.heading("Payments");
    const rows = escrow.filter((t) => t.percentage > 0);
    p.table(
      [["Payment", 170], ["Status", 62], ["Paid on", 78], ["Bank reference", 115], ["Amount (INR)", 90, "right"]],
      rows.map((t) => [`${t.label} (${t.percentage}%)`, { LOCKED: "Not due", ELIGIBLE: "Due", RELEASED: "Paid", FROZEN_DISPUTE: "On hold" }[t.releaseStatus], t.releasedAt ? fmtDate(t.releasedAt) : "-", t.payoutRef || "-", money(t.amount)])
    );
    const paid = rows.filter((t) => t.releaseStatus === "RELEASED").reduce((n, t) => n + t.amount, 0);
    p.totals([["Order value", money(order.vendorOrderValue)], ["Paid so far", money(paid)], ["Balance (INR)", money(order.vendorOrderValue - paid), true]]);
    p.line("This is a statement of payments, not a tax invoice. The manufacturer's own GST invoice to KrisluxECO is the tax document.", { size: 8, color: MUTED });
  },
  proforma(p, order, { draft, company }) {
    drawInvoice(p, { number: order.buyerOrderCode, date: new Date(), trackingCode: order.trackingCode, seller: company, buyer: draft.buyer, lines: draft.lines, agreedTotal: order.totalOrderValue }, { tax: false });
  },
  tax_invoice(p, order, { invoice }) {
    drawInvoice(p, invoice, { tax: true });
  },
  packing_list(p, order, { invoiceNumber, draft }) {
    p.head("PACKING LIST", [["Order", order.buyerOrderCode], ["Date", fmtDate(order.pickedUpAt || order.updatedAt)], ["Invoice no.", invoiceNumber], ["Tracking ID", order.trackingCode]]);
    const buyer = draft?.buyer;
    p.boxes([
      ["SHIP TO", buyer ? [buyer.name, buyer.contact, buyer.shipTo || buyer.address] : buyerRows(order)],
      ["SHIPMENT", [order.carrierDetails?.carrierName || "Courier not set yet", order.carrierDetails?.trackingNumber && `AWB ${order.carrierDetails.trackingNumber}`, `Gross weight ${order.declaredWeightKg ? `${order.declaredWeightKg} kg` : "not recorded"}`, order.pickedUpAt && `Sent ${fmtDate(order.pickedUpAt)}`]],
    ]);
    itemTable(p, order);
    p.line("Check that the seal is not broken before you open the carton. Record a video while opening.", { size: 9, bold: true });
  },
  async seal_label(p, order) {
    p.head("SEAL LABEL", [["PO no.", order.manufacturerPoCode]]);
    p.line("Print this page, cut along the dotted line and stick the label across the carton opening. Then record the live quality check.", { size: 10 });
    const png = await QRCode.toDataURL(order.sealCode, { errorCorrectionLevel: "H", width: 900, margin: 4 });
    const top = p.getY() + 20;
    p.doc.setDrawColor(...INK).setLineDashPattern([5, 4], 0).rect(130, top, 335, 400).setLineDashPattern([], 0);
    p.doc.addImage(png, "PNG", 160, top + 15, 275, 275, undefined, "FAST");
    p.doc.setFont("courier", "bold").setFontSize(22).setTextColor(...INK).text(order.sealCode, 297, top + 322, { align: "center" });
    p.font(13, true);
    p.doc.text("DO NOT ACCEPT IF BROKEN", 297, top + 355, { align: "center" });
    p.font(10, false);
    p.doc.text("KrisluxECO verified shipment", 297, top + 375, { align: "center" });
  },
  dispute_pdf(p, order, { escrow, qcMedia, vendor, invoiceNumber }) {
    p.head("EVIDENCE PACK", [["Buyer order", order.buyerOrderCode], ["Manufacturer PO", order.manufacturerPoCode], ["Invoice no.", invoiceNumber], ["Created", fmtTime(new Date())]], "Confidential");
    p.boxes([["BUYER", buyerRows(order)], ["MANUFACTURER", vendorRows(vendor)]]);
    p.line(order.disputeFrozen ? "Dispute open. Payments are on hold." : "No open dispute.", { bold: true, size: 11, color: order.disputeFrozen ? RED : GREEN });
    if (order.disputeReason) p.line(`Reason: ${order.disputeReason}`);
    if (order.disputeOutcome) p.line(`Outcome: ${{ RESUMED: "False alarm, order continued", ACCEPTED: "Delivery accepted", VENDOR_FAULT: "Manufacturer at fault, remaining payments cancelled" }[order.disputeOutcome] || order.disputeOutcome}`);
    if (order.unboxingWaivedReason) p.line(`Accepted by admin without buyer unboxing: ${order.unboxingWaivedReason}`);
    p.gap(6);
    const a = order.declaredWeightKg;
    const b = order.verifiedWeightKg;
    p.table([["Check", 175], ["At origin", 115], ["At delivery", 115], ["Difference", 110, "right"]], [["Weight", a ? `${a} kg` : "-", b ? `${b} kg` : "-", a && b ? `${((Math.abs(b - a) / a) * 100).toFixed(2)}% (limit 2.5%)` : "-"]]);
    p.line(`Seal issued: ${order.sealCode}`, { bold: true });
    p.gap(6);
    itemTable(p, order);
    p.heading("Payments to manufacturer");
    p.table([["Payment", 200], ["Status", 85], ["Bank reference", 130], ["Amount (INR)", 100, "right"]], escrow.filter((t) => t.percentage > 0).map((t) => [`${t.label} (${t.percentage}%)`, { LOCKED: "Not due", ELIGIBLE: "Due", RELEASED: "Paid", FROZEN_DISPUTE: "On hold" }[t.releaseStatus], t.payoutRef || "-", money(t.amount)]));
    p.heading("Live evidence");
    if (!qcMedia.length) {
      p.line("No evidence recorded.", { size: 9 });
      p.gap();
    }
    qcMedia.forEach((m, i) => {
      p.room(70);
      p.line(`${i + 1}. ${{ PRE_DISPATCH_QC: "Quality check at origin", "3PL_HANDOVER": "Handover to transport", DELIVERY_PROOF: "Delivery to the customer", BUYER_UNBOXING: "Buyer unboxing" }[m.checkpointStage]}: ${m.mediaType.toLowerCase()} by ${m.actorRole}, ${fmtTime(m.serverTimestamp)}`, { size: 9, bold: true });
      p.line(`GPS ${m.gpsLat}, ${m.gpsLng}   Weight ${m.recordedWeightKg ?? "-"} kg   Seal ${m.scannedSealCode || "-"}`, { size: 8.5 });
      p.line(`SHA-256 ${m.sha256Checksum}`, { size: 7.5, color: MUTED });
      p.line(m.storageUrl || "File archived by KrisluxECO", { size: 7.5, color: MUTED });
      p.gap(6);
    });
    p.heading("Full timeline");
    p.table([["Time", 125], ["By", 75], ["Event", 315]], (order.stageHistory || []).map((h) => [fmtTime(h.updatedAt), h.actor || "system", `${historyTitle(h.title)}${h.note ? `: ${h.note}` : ""}`]), { size: 8 });
  },
  async dpp_label(p, order, { req }) {
    const url = `${getSiteUrl(req)}/dpp/${order.trackingCode}`;
    p.head("PRODUCT PASSPORT", [["Order", order.buyerOrderCode]]);
    p.line("Scan to see where and how this product was made.", { size: 11 });
    const top = p.getY() + 20;
    p.doc.addImage(await QRCode.toDataURL(url, { width: 900, margin: 4 }), "PNG", 160, top, 275, 275, undefined, "FAST");
    p.font(9, false);
    p.doc.text(url, 297, top + 295, { align: "center" });
  },
};

export const DOCUMENT_TYPES = ["vendor_po", "vendor_invoice", "buyer_invoice", "packing_list", "seal_label", "dispute_pdf", "dpp_label"];

export async function generateSupplyChainPdf(type, order, extra) {
  const p = pdf(extra.company);
  await builders[type](p, order, extra);
  return p.bytes();
}

/** Draft data for the e-way bill portal. Fields we do not hold are listed in `missing`. */
export function buildEwayBillPayload(order, { company, draft, invoice }) {
  const src = invoice?.data || { ...draft, seller: company };
  const { seller, buyer, lines } = src;
  const t = computeInvoice({ lines, sellerState: seller.stateCode, buyerState: buyer.stateCode });
  const pin = (s) => Number((String(s || "").match(/\b[1-9]\d{5}\b/) || [])[0]) || null;
  const isExport = buyer.stateCode === EXPORT_STATE;
  const payload = {
    supplyType: "O",
    subSupplyType: isExport ? "3" : "1",
    docType: "INV",
    docNo: invoice?.number || null,
    docDate: invoice ? new Date(invoice.issuedAt).toLocaleDateString("en-GB", IST) : null,
    fromGstin: seller.gstin || null,
    fromTrdName: seller.name,
    fromAddr1: seller.address || null,
    fromPincode: pin(seller.address),
    fromStateCode: Number(seller.stateCode) || null,
    toGstin: isExport ? "URP" : buyer.gstin || "URP",
    toTrdName: buyer.name,
    toAddr1: buyer.shipTo || buyer.address,
    toPincode: isExport ? 999999 : pin(buyer.shipTo || buyer.address),
    toStateCode: Number(buyer.stateCode) || null,
    totalValue: t.complete ? t.taxable : null,
    cgstValue: t.cgst ?? null,
    sgstValue: t.sgst ?? null,
    igstValue: t.igst ?? null,
    totInvValue: t.complete ? t.total : order.totalOrderValue || null,
    transporterName: order.carrierDetails?.carrierName || "",
    transDocNo: order.carrierDetails?.trackingNumber || "",
    itemList: lines.map((l, i) => ({ productName: l.description, hsnCode: Number(l.hsn) || null, quantity: l.quantity, qtyUnit: l.unit || "OTH", taxableAmount: t.complete ? t.rows[i].taxable : null, gstRate: l.gstRate })),
  };
  const missing = Object.entries(payload).filter(([, v]) => v === null).map(([k]) => k);
  if (payload.itemList.some((l) => !l.hsnCode)) missing.push("hsnCode");
  return { ready: missing.length === 0, missing, payload };
}
