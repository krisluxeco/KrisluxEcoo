// KYC rules shared by the form (instant feedback) and the API (enforcement).

import { VENDOR_ROLES } from "@/lib/roles";

export const DOC_KINDS = {
  gst_certificate: "GST certificate",
  pan_card: "Business PAN card",
  iec_certificate: "Import Export Code (IEC) certificate",
  address_proof: "Factory / business address proof",
  import_id: "Import / business registration document",
  bank_proof: "Cancelled cheque or bank statement",
  compliance_certificate: "Udyam, ISO or other certificate",
};

/** Suppliers are paid by KrisluxECO, so their bank details are part of KYC. */
export const needsBank = (role) => VENDOR_ROLES.includes(role);
export const optionalDocs = (role) => (needsBank(role) ? ["compliance_certificate"] : []);

const isIndia = (country) => !country || country.trim().toLowerCase() === "india";

export const requiredDocs = (role, country = "India") => {
  if (!isIndia(country)) return ["import_id"];
  if (role === "exporter") return ["gst_certificate", "pan_card", "iec_certificate", "address_proof", "bank_proof"];
  if (role === "manufacturer" || role === "trader") return ["gst_certificate", "pan_card", "address_proof", "bank_proof"];
  return ["gst_certificate"];
};

const GSTIN_RE = /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
const PAN_RE = /^[A-Z]{5}\d{4}[A-Z]$/;
const IEC_RE = /^[A-Z0-9]{10}$/;
const IFSC_RE = /^[A-Z]{4}0[A-Z0-9]{6}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const CHARS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";

/** Validates structure and the official mod-36 check digit, so typos are caught. */
export const isValidGstin = (value) => {
  const g = String(value || "").trim().toUpperCase();
  if (!GSTIN_RE.test(g)) return false;
  let sum = 0;
  for (let i = 0; i < 14; i++) {
    const p = CHARS.indexOf(g[i]) * (i % 2 === 0 ? 1 : 2);
    sum += Math.floor(p / 36) + (p % 36);
  }
  return CHARS[(36 - (sum % 36)) % 36] === g[14];
};

/** Returns { errors: {field: message}, values } */
export const validateKyc = (body, role) => {
  const s = (v, max = 300) => (typeof v === "string" ? v.trim().slice(0, max) : "");
  const values = {
    companyName: s(body.companyName, 200),
    country: s(body.country, 60) || "India",
    gstin: s(body.gstin, 50).toUpperCase(),
    pan: s(body.pan, 20).toUpperCase(),
    iecCode: s(body.iecCode, 20).toUpperCase(),
    address: s(body.address, 500),
    mobile: s(body.mobile, 20),
    email: s(body.email, 120).toLowerCase(),
    accountName: needsBank(role) ? s(body.accountName, 200) : "",
    accountNumber: needsBank(role) ? s(body.accountNumber, 30).replace(/[\s-]/g, "") : "",
    ifsc: needsBank(role) ? s(body.ifsc, 20).toUpperCase() : "",
  };
  const errors = {};
  if (values.companyName.length < 2) errors.companyName = "Enter the legal business name.";
  if (values.address.length < 10) errors.address = "Enter the full address with city, state and PIN code.";
  if (!/^\+?[\d\s-]{10,17}$/.test(values.mobile)) errors.mobile = "Enter a valid mobile number.";
  if (!EMAIL_RE.test(values.email)) errors.email = "Enter a valid email address.";
  if (needsBank(role)) {
    if (values.accountName.length < 2) errors.accountName = "Enter the name on the bank account.";
    if (!/^\d{9,18}$/.test(values.accountNumber)) errors.accountNumber = "Enter the account number, 9 to 18 digits.";
    if (!IFSC_RE.test(values.ifsc)) errors.ifsc = "IFSC looks like SBIN0001234.";
  }

  if (isIndia(values.country)) {
    if (!isValidGstin(values.gstin)) errors.gstin = "This GSTIN is not valid. Check all 15 characters.";
    const needsPan = ["manufacturer", "exporter", "trader"].includes(role);
    if (needsPan && !values.pan) errors.pan = "PAN is required.";
    else if (values.pan && !PAN_RE.test(values.pan)) errors.pan = "PAN looks like ABCDE1234F.";
    else if (values.pan && !errors.gstin && values.gstin.slice(2, 12) !== values.pan)
      errors.pan = "PAN does not match the PAN inside your GSTIN.";
  } else {
    if (["manufacturer", "exporter", "trader"].includes(role)) errors.country = "Vendors must be registered in India.";
    if (values.gstin.length < 4) errors.gstin = "Enter your tax or import ID.";
  }
  if (role === "exporter" && !values.iecCode) errors.iecCode = "IEC is required for exporters.";
  else if (values.iecCode && !IEC_RE.test(values.iecCode)) errors.iecCode = "IEC has 10 letters or digits.";
  return { errors, values };
};

/** One plain-language KYC state for every screen. */
export const kycState = (u) => {
  if (u?.kycStatus === "APPROVED") return "approved";
  if (u?.kycStatus === "SUSPENDED") return "suspended";
  if (u?.kycStatus === "REJECTED") return "rejected";
  return u?.kycDocs?.submittedAt ? "review" : "not_submitted";
};
