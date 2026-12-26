// Rules for partner applications, shared by the public form (instant feedback) and the API (enforcement).

export const APPLICATION_STATUSES = ["applied", "shortlisted", "sample_testing", "passed", "invited", "approved", "rejected"];

export const APPLICATION_LABELS = {
  applied: "To screen",
  shortlisted: "Shortlisted",
  sample_testing: "Sample testing",
  passed: "Samples passed",
  invited: "KYC invited",
  approved: "Approved",
  rejected: "Rejected",
};

/** Moves an admin can make by hand. "invited" and "approved" are set by the invite and by KYC approval. */
export const NEXT_STATUSES = {
  applied: ["shortlisted", "rejected"],
  shortlisted: ["sample_testing", "rejected"],
  sample_testing: ["passed", "rejected"],
  passed: ["rejected"],
  invited: ["rejected"],
  approved: [],
  rejected: ["applied"],
};

/** The partner must be told something specific at these steps. */
export const NOTE_REQUIRED = ["shortlisted", "rejected"];

export const PARTNER_TYPES = [
  ["manufacturer", "Manufacturer", "Workshop, SHG or factory making products"],
  ["exporter", "Exporter", "Vendor supplying for export"],
  ["trader", "Trader", "Vendor supplying finished goods"],
];
export const ENTITY_TYPES = ["SHG", "Cooperative", "MSME", "Factory", "Trading or export company", "Other"];
export const FIBRES = ["Water Hyacinth", "Kauna Grass", "Sitalpati", "Bamboo", "Cane", "Hemp", "Jute", "Sabai Grass", "Banana Fibre", "Milkweed", "Other"];
export const CATEGORIES = ["Home Décor", "Kitchen", "Hospitality", "Packaging", "Other"];
export const DISPATCH_TIMES = ["Within 1 week", "1 to 2 weeks", "2 to 4 weeks", "More than 4 weeks"];
export const STATES = [
  "Andaman and Nicobar Islands", "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chandigarh", "Chhattisgarh",
  "Dadra and Nagar Haveli and Daman and Diu", "Delhi", "Goa", "Gujarat", "Haryana", "Himachal Pradesh", "Jammu and Kashmir",
  "Jharkhand", "Karnataka", "Kerala", "Ladakh", "Lakshadweep", "Madhya Pradesh", "Maharashtra", "Manipur", "Meghalaya", "Mizoram",
  "Nagaland", "Odisha", "Puducherry", "Punjab", "Rajasthan", "Sikkim", "Tamil Nadu", "Telangana", "Tripura", "Uttar Pradesh",
  "Uttarakhand", "West Bengal",
];

export const CATALOGUE_TYPES = ["pdf", "pptx", "zip"];
export const MAX_CATALOGUE_BYTES = 25 * 1024 * 1024;

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const MOBILE_RE = /^\+?[\d\s-]{10,17}$/;

const isLink = (v) => {
  try {
    const u = new URL(v);
    return ["http:", "https:"].includes(u.protocol) && u.hostname.includes(".");
  } catch {
    return false;
  }
};
/** "instagram.com/me" is what people type, so the missing https:// is added. */
const asLink = (v) => (v && !/^[a-z][a-z\d+.-]*:/i.test(v) ? `https://${v}` : v);

/** Returns { errors: {field: message}, values }. The uploaded file is checked separately. */
export const validateApplication = (body, hasFile) => {
  const s = (v, max = 200) => (typeof v === "string" ? v.trim().slice(0, max) : "");
  const pick = (list, allowed) => (Array.isArray(list) ? allowed.filter((x) => list.includes(x)) : []);
  const count = (v) => (/^\d{1,9}$/.test(String(v ?? "").trim()) ? Number(v) : 0);
  const values = {
    partnerType: s(body.partnerType),
    organisationName: s(body.organisationName),
    contactPerson: s(body.contactPerson, 120),
    mobile: s(body.mobile, 20),
    email: s(body.email, 120).toLowerCase(),
    state: s(body.state),
    district: s(body.district, 100),
    entityType: s(body.entityType),
    fibres: pick(body.fibres, FIBRES),
    categories: pick(body.categories, CATEGORIES),
    monthlyCapacity: count(body.monthlyCapacity),
    moq: count(body.moq),
    catalogueLink: asLink(s(body.catalogueLink, 1000)),
    canSample: body.canSample === "yes",
    dispatchTime: body.canSample === "yes" ? s(body.dispatchTime) : "",
    website: asLink(s(body.website, 300)),
  };
  // "Other" is saved together with what the applicant typed.
  const other = { fibres: s(body.otherFibre, 100), categories: s(body.otherCategory, 100), entityType: s(body.otherEntity, 100) };
  const errors = {};
  if (!PARTNER_TYPES.some(([k]) => k === values.partnerType)) errors.partnerType = "Choose one.";
  if (values.organisationName.length < 2) errors.organisationName = "Enter your workshop or company name.";
  if (values.contactPerson.length < 2) errors.contactPerson = "Enter the contact person's name.";
  if (!MOBILE_RE.test(values.mobile)) errors.mobile = "Enter a valid mobile number.";
  if (!EMAIL_RE.test(values.email)) errors.email = "Enter a valid email address.";
  if (!STATES.includes(values.state)) errors.state = "Choose your state.";
  if (values.district.length < 2) errors.district = "Enter your district.";
  if (!ENTITY_TYPES.includes(values.entityType)) errors.entityType = "Choose one.";
  if (!values.fibres.length) errors.fibres = "Choose at least one material.";
  if (!values.categories.length) errors.categories = "Choose at least one product type.";
  for (const key of ["fibres", "categories"]) {
    if (!values[key].includes("Other")) continue;
    if (other[key]) values[key] = values[key].map((v) => (v === "Other" ? `Other: ${other[key]}` : v));
    else errors[key] = "Type what Other means.";
  }
  if (values.entityType === "Other") {
    if (other.entityType) values.entityType = `Other: ${other.entityType}`;
    else errors.entityType = "Type your organisation type.";
  }
  if (!values.monthlyCapacity) errors.monthlyCapacity = "Enter how many units you can make in a month.";
  if (!values.moq) errors.moq = "Enter your minimum order in units.";
  if (values.catalogueLink && !isLink(values.catalogueLink)) errors.catalogueLink = "Paste the full link to your catalogue.";
  else if (!values.catalogueLink && !hasFile) errors.catalogueLink = "Upload your catalogue or paste a link to it.";
  if (!["yes", "no"].includes(body.canSample)) errors.canSample = "Choose Yes or No.";
  else if (values.canSample && !DISPATCH_TIMES.includes(values.dispatchTime)) errors.dispatchTime = "Choose when you can send it.";
  if (values.website && !isLink(values.website)) errors.website = "Enter a valid link, or leave this empty.";
  return { errors, values };
};
