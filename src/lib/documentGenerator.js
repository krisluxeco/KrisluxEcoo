import { jsPDF } from "jspdf";

const fmtDate = (d) =>
  d ? new Date(d).toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "—";

/**
 * Generates a Blind-Shipping PDF (Vendor PO or Buyer Commercial/GST Invoice or Legal Dispute Pack).
 * Returns a Uint8Array ready for NextResponse.
 */
export function generateSupplyChainPdf({ type, order, qcMedia = [], escrow = [] }) {
  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const margin = 44;
  let y = 50;

  const line = (text, size = 10, bold = false, color = [28, 28, 26]) => {
    doc.setFont("helvetica", bold ? "bold" : "normal");
    doc.setFontSize(size);
    doc.setTextColor(...color);
    const wrapped = doc.splitTextToSize(String(text || ""), 505);
    if (y + wrapped.length * (size + 4) > 780) {
      doc.addPage();
      y = 50;
    }
    doc.text(wrapped, margin, y);
    y += wrapped.length * (size + 4) + 2;
  };

  const hr = () => {
    doc.setDrawColor(210, 200, 185);
    doc.line(margin, y, 550, y);
    y += 14;
  };

  // Header
  line("KRISLUXECO PRIVATE LIMITED", 16, true, [20, 30, 23]);
  line("Zero-Trust Supply Chain · Blind-Shipping & Escrow Document", 9, false, [140, 109, 59]);
  y += 6;
  hr();

  if (type === "vendor_po") {
    line(`MANUFACTURER PURCHASE ORDER: ${order.manufacturerPoCode || order.trackingCode}`, 13, true);
    line(`Issued At: ${fmtDate(order.createdAt)} | SLA Dispatch Deadline: ${fmtDate(order.slaDispatchDeadline)}`, 9);
    line(`Tamper-Evident Seal Code: ${order.sealCode || "Pending"}`, 9);
    line("Buyer Identity: [MASKED BY KRISLUXECO BLIND-SHIPPING PROTOCOL]", 9, true, [140, 109, 59]);
    y += 8;
    hr();
    line("ITEMS & SPECIFICATIONS", 11, true);
    (order.items || []).forEach((item, idx) => {
      line(
        `${idx + 1}. ${item.productName} — Qty: ${item.quantity} pcs${item.material ? ` | Material: ${item.material}` : ""}${item.prepDayRange ? ` | Prep: ${item.prepDayRange}` : ""}`,
        10
      );
    });
    if (order.additionalInfo) {
      y += 6;
      line("Production Notes:", 10, true);
      line(order.additionalInfo, 9);
    }
  } else if (type === "buyer_invoice") {
    line(`COMMERCIAL / GST INVOICE: ${order.buyerOrderCode || order.trackingCode}`, 13, true);
    line(`Date: ${fmtDate(order.createdAt)} | Tracking ID: ${order.trackingCode}`, 9);
    line(`Origin: KrisluxECO Certified Artisan Network, Bihar, India (Factory Masked)`, 9, true, [74, 103, 65]);
    y += 8;
    hr();
    line("BILLED TO:", 10, true);
    line(`${order.customerDetails?.companyName || order.customerDetails?.contactPerson || "Buyer"}`, 10);
    line(`Email: ${order.customerDetails?.email || "—"} | Phone: ${order.customerDetails?.phone || "—"}`, 9);
    if (order.customerDetails?.gstNumber) line(`GSTIN: ${order.customerDetails.gstNumber}`, 9);
    if (order.customerDetails?.address) line(`Address: ${order.customerDetails.address}`, 9);
    y += 8;
    hr();
    line("ORDER LINE ITEMS", 11, true);
    (order.items || []).forEach((item, idx) => {
      line(`${idx + 1}. ${item.productName} — Qty: ${item.quantity} pcs`, 10);
    });
    y += 6;
    line(`Total Order Value: INR ${(order.totalOrderValue || 0).toLocaleString("en-IN")}`, 11, true);
  } else {
    // 1-Click Legal Dispute Evidence PDF
    line(`LEGAL DISPUTE EVIDENCE PACK: ${order.trackingCode}`, 14, true, [180, 30, 30]);
    line(`Buyer Order: ${order.buyerOrderCode || "—"} | Vendor PO: ${order.manufacturerPoCode || "—"}`, 10, true);
    line(`Dispute Status: ${order.disputeFrozen ? "FROZEN_DISPUTE" : "ACTIVE"} | Reason: ${order.disputeReason || "Manual Review"}`, 9);
    line(`Declared Weight: ${order.declaredWeightKg ?? "—"} kg | Verified Weight: ${order.verifiedWeightKg ?? "—"} kg`, 9);
    line(`Seal Code: ${order.sealCode || "—"} | Seal SHA-256: ${order.sealQrHash || "—"}`, 8);
    y += 8;
    hr();
    line("ESCROW LEDGER", 11, true);
    escrow.forEach((t) => {
      line(`Tranche ${t.trancheNumber} (${t.label}): ${t.percentage}% — INR ${t.amount} [${t.releaseStatus}]`, 9);
    });
    y += 8;
    hr();
    line("CRYPTOGRAPHIC QC MEDIA VAULT LOGS (SHA-256 & GPS)", 11, true);
    if (qcMedia.length === 0) {
      line("No QC media captured.", 9);
    } else {
      qcMedia.forEach((m, idx) => {
        line(`${idx + 1}. [${m.checkpointStage}] ${m.mediaType} by ${m.actorRole} | Server Time: ${fmtDate(m.serverTimestamp)}`, 9, true);
        line(`   GPS: ${m.gpsLat}, ${m.gpsLng} | Weight: ${m.recordedWeightKg ?? "—"} kg | Seal: ${m.scannedSealCode || "—"}`, 8);
        line(`   SHA-256: ${m.sha256Checksum}`, 8);
        line(`   URL: ${m.storageUrl}`, 8);
      });
    }
  }

  return doc.output("arraybuffer");
}

export function buildEwayBillPayload(order) {
  return {
    supplyType: "O",
    subSupplyType: "1",
    docType: "INV",
    docNo: order.buyerOrderCode || order.trackingCode,
    docDate: new Date(order.createdAt || Date.now()).toLocaleDateString("en-GB"),
    fromTrdName: "Krisluxeco Private Limited",
    fromPlace: "Begusarai",
    fromStateCode: 10, // Bihar
    toTrdName: order.customerDetails?.companyName || order.customerDetails?.contactPerson || "Buyer",
    toGstin: order.customerDetails?.gstNumber || "URP",
    toAddr1: order.customerDetails?.address || "",
    totalValue: order.totalOrderValue || 0,
    transporterName: order.carrierDetails?.carrierName || "",
    transDocNo: order.carrierDetails?.trackingNumber || "",
    itemList: (order.items || []).map((i) => ({
      productName: i.productName,
      quantity: i.quantity,
      qtyUnit: "PCS",
    })),
  };
}
