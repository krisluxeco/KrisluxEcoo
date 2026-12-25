/* Rules for job applications, shared by the form (instant feedback) and the API (enforcement). */
import { EMAIL_RE, MOBILE_RE } from "@/lib/partnerApplication";

export const JOB_APPLICATION_LABELS = { new: "New", shortlisted: "Shortlisted", hired: "Hired", rejected: "Rejected" };
export const JOB_APPLICATION_STATUSES = Object.keys(JOB_APPLICATION_LABELS);

export const MAX_CV_BYTES = 4 * 1024 * 1024;

/** Returns a clean https link to a Google Drive or Docs file, or "" when it is something else. */
export const driveLink = (value) => {
  const v = String(value || "").trim();
  try {
    const u = new URL(/^[a-z][a-z\d+.-]*:/i.test(v) ? v : `https://${v}`);
    const ok = u.protocol === "https:" && ["drive.google.com", "docs.google.com"].includes(u.hostname) && !u.username && u.pathname.length > 1;
    return ok ? u.href : "";
  } catch {
    return "";
  }
};

/** Returns { errors: {field: message}, values }. An attached PDF is checked separately and replaces the link. */
export const validateJobApplication = (body, hasFile = false) => {
  const s = (v, max) => (typeof v === "string" ? v.trim().slice(0, max) : "");
  const values = {
    name: s(body?.name, 120),
    mobile: s(body?.mobile, 20),
    email: s(body?.email, 120).toLowerCase(),
    city: s(body?.city, 100),
    experience: s(body?.experience, 100),
    cvLink: hasFile ? "" : driveLink(s(body?.cvLink, 1000)),
    message: s(body?.message, 1500),
  };
  const errors = {};
  if (values.name.length < 2) errors.name = "Enter your full name.";
  if (!MOBILE_RE.test(values.mobile)) errors.mobile = "Enter a valid mobile number.";
  if (!EMAIL_RE.test(values.email)) errors.email = "Enter a valid email address.";
  if (values.city.length < 2) errors.city = "Enter your city.";
  if (!hasFile && !values.cvLink) errors.cvLink = s(body?.cvLink, 1000) ? "Use a Google Drive link, or attach a PDF." : "Attach your CV as a PDF, or paste a Google Drive link.";
  return { errors, values };
};
