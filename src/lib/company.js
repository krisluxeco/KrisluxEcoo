import SiteSettings from "@/models/siteSettings.model";
import { stateOf } from "@/lib/invoice";

/** Company details printed on documents. Set in the admin profile; .env values are the fallback. Needs a DB connection. */
export async function getCompany() {
  const s = await SiteSettings.findOne({ key: "default" }).lean();
  const c = s?.company || {};
  const gstin = (c.gstin || process.env.COMPANY_GSTIN || "").trim().toUpperCase();
  return {
    name: c.legalName || process.env.COMPANY_LEGAL_NAME || "Krisluxeco Private Limited",
    address: c.address || process.env.COMPANY_ADDRESS || "",
    hubAddress: c.hubAddress || "",
    gstin,
    stateCode: stateOf(gstin),
    pan: gstin ? gstin.slice(2, 12) : "",
    hsn: c.hsn || process.env.COMPANY_DEFAULT_HSN || "",
    lut: c.lut || "",
    phone: s?.contactPhone || "",
    email: s?.contactEmail || "",
    bank: { accountName: c.accountName || "", bankName: c.bankName || "", accountNumber: c.accountNumber || "", ifsc: c.ifsc || "", upi: c.upi || "" },
  };
}
