/* Rules for vacancies, shared by the admin screen, the APIs and the public page. */

export const JOB_TYPES = ["Full-time", "Part-time", "Contract", "Internship", "Freelance"];

const LIMITS = { title: 120, department: 80, location: 120, experience: 80, salary: 80, description: 5000, requirements: 5000 };
const FILE_ID_RE = /^krisluxeco\/vacancies\/[0-9a-f-]{36}\.pdf$/;

export const todayIndia = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(new Date());
export const isExpired = (v) => Boolean(v.lastDate && v.lastDate < todayIndia());
/** Database filter for what visitors may see: active, and the last date has not passed. */
export const openFilter = () => ({ isActive: true, $or: [{ lastDate: "" }, { lastDate: { $gte: todayIndia() } }] });

const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s)) && new Date(s).toISOString().startsWith(s);

/** Keeps only known fields. Returns { data } or { error }. */
export const readVacancy = (body) => {
  const data = {};
  for (const [key, max] of Object.entries(LIMITS)) {
    data[key] = String(body?.[key] ?? "").trim();
    if (data[key].length > max) return { error: `The ${key} is too long. Keep it under ${max} characters.` };
  }
  if (!data.title) return { error: "Enter the job title." };
  if (!data.description) return { error: "Enter the job description." };
  if (!JOB_TYPES.includes(body.type)) return { error: "Choose a job type." };
  data.type = body.type;
  data.openings = Number(body.openings);
  if (!Number.isInteger(data.openings) || data.openings < 1 || data.openings > 999) return { error: "Openings must be a number from 1 to 999." };
  data.lastDate = String(body.lastDate ?? "");
  if (data.lastDate && !isDate(data.lastDate)) return { error: "Choose a valid last date." };
  data.isActive = body.isActive !== false;
  if (body.file?.publicId) {
    if (!FILE_ID_RE.test(body.file.publicId)) return { error: "Upload the PDF again." };
    data.file = { publicId: body.file.publicId, resourceType: "raw", format: "pdf", name: String(body.file.name || "Job details.pdf").slice(0, 150) };
  }
  return { data };
};
