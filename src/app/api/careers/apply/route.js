import { NextResponse } from "next/server";
import mongoose from "mongoose";
import connectDb from "@/lib/db";
import JobApplication from "@/models/jobApplication.model";
import SiteSettings from "@/models/siteSettings.model";
import Vacancy from "@/models/vacancy.model";
import { openFilter } from "@/lib/careers";
import { MAX_CV_BYTES, validateJobApplication } from "@/lib/jobApplication";
import { escapeHtml, getSiteUrl, sendMail, simpleEmail } from "@/lib/mailer";
import { removePrivateFiles, sniffType, storeFile } from "@/lib/mediaStore";
import { rateLimiter } from "@/lib/rateLimit";
import { fail, handleError } from "@/lib/apiError";

const limited = rateLimiter(5, 10 * 60 * 1000);

const badFile = (message, status = 400) => fail(message, status, { errors: { cvLink: message } });

// Public on purpose: applicants have no account. Takes form data, with an optional PDF in "cv".
export async function POST(req) {
  try {
    const data = await req.formData().catch(() => null);
    if (!data) return fail("Invalid request.");
    const { cv, ...body } = Object.fromEntries(data);
    const hasFile = Boolean(cv && typeof cv !== "string" && cv.size);
    // Hidden field that only bots fill in.
    if (body.company_url) return fail("Could not send your application. Please try again.");
    const { errors, values } = validateJobApplication(body, hasFile);
    if (Object.keys(errors).length) return fail("Please fix the highlighted fields.", 400, { errors });
    if (hasFile && cv.size > MAX_CV_BYTES) return badFile("The PDF must be smaller than 4 MB.", 413);
    const pdf = hasFile ? Buffer.from(await cv.arrayBuffer()) : null;
    if (pdf && sniffType(pdf)?.ext !== "pdf") return badFile("Attach your CV as a PDF file.");
    if (body.vacancyId && !mongoose.isValidObjectId(body.vacancyId)) return fail("This job is no longer open.", 404);
    if (limited(req)) return fail("Too many applications from this connection. Please try again in a few minutes.", 429);

    await connectDb();
    const settings = await SiteSettings.getOrCreate();
    if (!settings.showCareers) return fail("Applications are closed right now.", 404);
    const vacancy = body.vacancyId ? await Vacancy.findOne({ _id: body.vacancyId, ...openFilter() }).select("title").lean() : null;
    if (body.vacancyId && !vacancy) return fail("This job is no longer open.", 404);
    const vacancyId = vacancy?._id || null;
    if (await JobApplication.exists({ email: values.email, vacancyId })) return fail("We already have your application with this email address.", 409);

    const jobTitle = vacancy?.title || "General application";
    const cvFile = pdf ? { ...(await storeFile(pdf, { folder: "job-applications", ext: "pdf", isPrivate: true })), name: cv.name.slice(0, 150) } : undefined;
    let application;
    try {
      application = await JobApplication.create({ ...values, vacancyId, jobTitle, cvFile });
    } catch (err) {
      if (cvFile) await removePrivateFiles([cvFile]);
      throw err;
    }
    const cvUrl = cvFile ? `${getSiteUrl(req)}/api/admin/job-applications/${application._id}/file` : values.cvLink;

    // The application is saved, so a mail problem must not turn into an error for the applicant.
    const rows = [["Job", jobTitle], ["Name", values.name], ["Mobile", values.mobile], ["Email", values.email], ["City", values.city], ["Experience", values.experience], ["Message", values.message]];
    await Promise.all([
      sendMail({
        to: settings.careers?.email || settings.contactEmail,
        replyTo: values.email,
        attachments: pdf ? [{ filename: `CV-${values.name.replace(/[^\p{L}\p{N}]+/gu, "-")}.pdf`, content: pdf.toString("base64") }] : [],
        subject: `Job application: ${jobTitle}, ${values.name}`.replace(/[\r\n]+/g, " "),
        html: simpleEmail({
          title: "New job application",
          body: `${rows.filter(([, v]) => v).map(([k, v]) => `<strong>${k}:</strong> ${escapeHtml(v).replace(/\n/g, "<br/>")}`).join("<br/>")}<br/><br/><strong>CV:</strong> ${cvFile ? "attached to this email as a PDF" : `<span style="word-break:break-all;">${escapeHtml(values.cvLink)}</span>`}<br/><br/><a href="${getSiteUrl(req)}/admin/job-applications">See all job applications</a>`,
          href: escapeHtml(cvUrl),
          label: "OPEN CV",
        }),
      }),
      sendMail({
        to: values.email,
        subject: "We received your job application",
        html: simpleEmail({
          title: "We received your application",
          body: `Hello ${escapeHtml(values.name)},<br/><br/>Thank you for applying to KrisluxECO (${escapeHtml(jobTitle)}). Our team will read your application and contact you if it is a match.${cvFile ? "" : "<br/><br/>Please keep your CV link open to anyone who has it, so we can read it."}`,
          href: `${getSiteUrl(req)}/careers`,
          label: "SEE OPEN POSITIONS",
        }),
      }),
    ]);
    return NextResponse.json({ success: true }, { status: 201 });
  } catch (error) {
    return handleError(error, "Job application");
  }
}
