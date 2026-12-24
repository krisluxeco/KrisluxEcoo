import { buyerCompany } from "@/lib/orderRules";
// Invoice maths and rules, shared by the admin form (live total) and the server (enforcement).
import { isValidGstin } from "@/lib/kycValidation";

export const EXPORT_STATE = "96";
export const STATES = {
  "01": "Jammu and Kashmir", "02": "Himachal Pradesh", "03": "Punjab", "04": "Chandigarh", "05": "Uttarakhand", "06": "Haryana", "07": "Delhi",
  "08": "Rajasthan", "09": "Uttar Pradesh", 10: "Bihar", 11: "Sikkim", 12: "Arunachal Pradesh", 13: "Nagaland", 14: "Manipur", 15: "Mizoram",
  16: "Tripura", 17: "Meghalaya", 18: "Assam", 19: "West Bengal", 20: "Jharkhand", 21: "Odisha", 22: "Chhattisgarh", 23: "Madhya Pradesh",
  24: "Gujarat", 26: "Dadra and Nagar Haveli and Daman and Diu", 27: "Maharashtra", 29: "Karnataka", 30: "Goa", 31: "Lakshadweep", 32: "Kerala",
  33: "Tamil Nadu", 34: "Puducherry", 35: "Andaman and Nicobar Islands", 36: "Telangana", 37: "Andhra Pradesh", 38: "Ladakh",
  [EXPORT_STATE]: "Outside India (export)",
};
// Union territories without a legislature charge UTGST in place of SGST.
const UTGST = ["04", "26", "31", "35", "38"];

export const stateOf = (gstin) => (isValidGstin(gstin) && STATES[gstin.slice(0, 2)] ? gstin.slice(0, 2) : "");
export const stateLabel = (code) => (STATES[code] ? `${STATES[code]} (${code})` : "");

const num = (v) => (v === "" || v === null || v === undefined || !Number.isFinite(Number(v)) ? null : Number(v));

/**
 * Totals in paise, returned in rupees. `rate` is the price per unit before GST.
 * Returns null amounts until every line has a rate and a GST percentage.
 */
export function computeInvoice({ lines, sellerState, buyerState }) {
  const intra = !!sellerState && sellerState === buyerState;
  const half2 = UTGST.includes(sellerState) ? "UTGST" : "SGST";
  const complete = lines.length > 0 && lines.every((l) => num(l.rate) !== null && num(l.gstRate) !== null && num(l.quantity) > 0);
  if (!complete) return { complete: false, intra, half2 };

  const byRate = new Map();
  const rows = lines.map((l) => {
    const taxable = Math.round(num(l.quantity) * num(l.rate) * 100);
    const gst = num(l.gstRate);
    // CGST and SGST are always equal, so each half is rounded by itself.
    const cgst = intra ? Math.round((taxable * gst) / 200) : 0;
    const igst = intra ? 0 : Math.round((taxable * gst) / 100);
    const group = byRate.get(gst) || { gstRate: gst, taxable: 0, cgst: 0, sgst: 0, igst: 0 };
    group.taxable += taxable;
    group.cgst += cgst;
    group.sgst += cgst;
    group.igst += igst;
    byRate.set(gst, group);
    return { taxable: taxable / 100, tax: (cgst * 2 + igst) / 100, amount: (taxable + cgst * 2 + igst) / 100 };
  });
  const groups = [...byRate.values()].sort((a, b) => a.gstRate - b.gstRate);
  const sum = (k) => groups.reduce((n, g) => n + g[k], 0);
  const exact = sum("taxable") + sum("cgst") + sum("sgst") + sum("igst");
  const total = Math.round(exact / 100) * 100;
  return {
    complete: true, intra, half2, rows,
    taxes: groups.map((g) => ({ gstRate: g.gstRate, taxable: g.taxable / 100, cgst: g.cgst / 100, sgst: g.sgst / 100, igst: g.igst / 100 })),
    taxable: sum("taxable") / 100, cgst: sum("cgst") / 100, sgst: sum("sgst") / 100, igst: sum("igst") / 100,
    roundOff: (total - exact) / 100, total: total / 100,
  };
}

/** Starting values for the form: saved details, else whatever the order already tells us. */
export function invoiceDraft(order, { buyer, seller } = {}) {
  const saved = order.invoiceDraft;
  const c = order.customerDetails || {};
  const gstin = (saved?.buyer?.gstin ?? (c.gstNumber || buyer?.kycDocs?.gstin || "")).toUpperCase();
  const lines = saved?.lines?.length
    ? saved.lines
    : (order.items || []).map((i) => {
        const gst = order.gstRatePct ?? null;
        // One product and an agreed total: the price per piece follows from them.
        const rate = order.items.length === 1 && order.totalOrderValue > 0 && gst !== null
          ? Number((order.totalOrderValue / (1 + gst / 100) / i.quantity).toFixed(4)) : null;
        return { description: i.productName, hsn: seller?.hsn || "", quantity: i.quantity, unit: "PCS", rate, gstRate: gst };
      });
  return {
    lines: lines.map(({ description, hsn, quantity, unit, rate, gstRate }) => ({ description, hsn: hsn || "", quantity, unit: unit || "", rate: rate ?? null, gstRate: gstRate ?? null })),
    buyer: {
      name: saved?.buyer?.name ?? (buyerCompany(c) || buyer?.companyName || c.contactPerson || ""),
      contact: saved?.buyer?.contact ?? [c.contactPerson, c.phone].filter(Boolean).join(", "),
      gstin,
      address: saved?.buyer?.address ?? (c.address || buyer?.kycDocs?.address || ""),
      stateCode: saved?.buyer?.stateCode ?? stateOf(gstin),
      shipTo: saved?.buyer?.shipTo ?? "",
    },
  };
}

const LATIN = /^[\x20-\x7E\xA0-\xFF–—‘’“”₹\r\n]*$/;

/** Everything that stops a legal tax invoice, in plain words. Empty when it can be issued. */
export function invoiceProblems({ lines, buyer }, seller) {
  const out = [];
  if (!seller.address) out.push("Add your company address in My profile.");
  if (!isValidGstin(seller.gstin)) out.push("Add your company GSTIN in My profile.");
  if (!buyer.name) out.push("Enter the buyer's name.");
  if ((buyer.address || "").length < 10) out.push("Enter the buyer's full address.");
  if (!STATES[buyer.stateCode]) out.push("Choose the buyer's state.");
  const isExport = buyer.stateCode === EXPORT_STATE;
  if (buyer.gstin && !isExport) {
    if (!isValidGstin(buyer.gstin)) out.push("The buyer's GSTIN is not valid. Correct it, or leave it empty for an unregistered buyer.");
    else if (buyer.gstin.slice(0, 2) !== buyer.stateCode) out.push("The buyer's state does not match the GSTIN.");
  }
  lines.forEach((l, i) => {
    const n = `Line ${i + 1}`;
    if (!l.description) out.push(`${n}: enter a description.`);
    if (!/^\d{4,8}$/.test(l.hsn || "")) out.push(`${n}: enter the HSN code (4 to 8 digits).`);
    if (!(num(l.quantity) > 0)) out.push(`${n}: enter the quantity.`);
    if (!(num(l.rate) > 0)) out.push(`${n}: enter the price.`);
    if (num(l.gstRate) === null) out.push(`${n}: enter the GST rate.`);
  });
  if (isExport && lines.every((l) => num(l.gstRate) === 0) && !seller.lut) out.push("Export without GST needs your LUT number in My profile.");
  if (![buyer.name, buyer.address, buyer.contact, buyer.shipTo, ...lines.map((l) => l.description)].every((v) => LATIN.test(v || ""))) {
    out.push("Use English letters. The PDF cannot print other scripts.");
  }
  return out;
}

const ONES = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"];
const TENS = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];
const words = (n) => {
  if (n < 20) return ONES[n];
  if (n < 100) return `${TENS[Math.floor(n / 10)]} ${ONES[n % 10]}`.trim();
  for (const [size, name] of [[10000000, "Crore"], [100000, "Lakh"], [1000, "Thousand"], [100, "Hundred"]]) {
    if (n >= size) return `${words(Math.floor(n / size))} ${name} ${words(n % size)}`.trim();
  }
  return "";
};
export const amountInWords = (value) => {
  const paise = Math.round((Number(value) || 0) * 100);
  const r = Math.floor(paise / 100);
  const p = paise % 100;
  return `Rupees ${words(r) || "Zero"}${p ? ` and ${words(p)} Paise` : ""} Only`;
};

/** Indian financial year (April to March) in IST, e.g. "26-27". */
export const financialYear = (date = new Date()) => {
  const [y, m] = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit" }).format(date).split("-").map(Number);
  const start = m >= 4 ? y : y - 1;
  return `${String(start).slice(2)}-${String(start + 1).slice(2)}`;
};
