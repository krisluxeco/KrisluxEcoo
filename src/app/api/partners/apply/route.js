import { NextResponse } from "next/server";
import crypto from "crypto";
import connectDb from "@/lib/db";
import PartnerApplication from "@/models/partnerApplication.model";
import { MAX_CATALOGUE_BYTES, validateApplication } from "@/lib/partnerApplication";
import { findCatalogue } from "@/lib/mediaStore";
import { rateLimiter } from "@/lib/rateLimit";
import { fail, handleError } from "@/lib/apiError";
import { notifyAdmin } from "@/lib/supplyChain";
import { escapeHtml, getSiteUrl, sendMail, simpleEmail } from "@/lib/mailer";
import { ROLE_LABELS } from "@/lib/roles";

const limited = rateLimiter(5, 10 * 60 * 1000);

// No 0/O or 1/I, because people read these out on the phone.
const LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const newReference = () => `KLX-APP-${Array.from({ length: 6 }, () => LETTERS[crypto.randomInt(LETTERS.length)]).join("")}`;

// Public on purpose: applicants have no account until their samples pass.
export async function POST(req) {
  try {
    const body = await req.json();
    // Hidden field that only bots fill in.
    if (body.company_url) return fail("Could not send your application. Please try again.");

    const { errors, values } = validateApplication(body, Boolean(body.catalogueId));
    if (Object.keys(errors).length) return fail("Please fix the highlighted fields.", 400, { errors });
    if (limited(req)) return fail("Too many applications from this connection. Please try again in a few minutes.", 429);

    await connectDb();
    if (await PartnerApplication.exists({ email: values.email, status: { $ne: "rejected" } })) {
      return fail("We already have an application with this email. Please check your inbox for the reference ID, or contact us.", 409);
    }

    let catalogueFile = null;
    if (body.catalogueId) {
      const file = await findCatalogue(body.catalogueId);
      const bad = !file || file.size > MAX_CATALOGUE_BYTES || (await PartnerApplication.exists({ "catalogueFile.publicId": file.publicId }));
      if (bad) return fail("Your catalogue did not upload correctly. Please upload it again or paste a link.", 400, { errors: { catalogueLink: "Upload it again or paste a link." } });
      catalogueFile = { ...file, name: String(body.catalogueName || "Catalogue").slice(0, 120) };
    }

    let application;
    for (let attempt = 0; !application; attempt++) {
      try {
        application = await PartnerApplication.create({
          ...values,
          catalogueFile,
          reference: newReference(),
          log: [{ status: "applied", by: values.contactPerson }],
        });
      } catch (err) {
        if (err.code !== 11000 || attempt >= 4) throw err; // the reference was taken: try another
      }
    }

    const { reference } = application;
    const [mail] = await Promise.all([
      sendMail({
        to: values.email,
        subject: `We received your application: ${reference}`,
        html: simpleEmail({
          title: "We received your application",
          body: `Hello ${escapeHtml(values.contactPerson)},<br/><br/>Thank you for applying for <strong>${escapeHtml(values.organisationName)}</strong>. Your reference ID is <strong>${reference}</strong>.<br/><br/>Next is Step 2, Screening. Our team will review your products and catalogue, and we will email you the result.`,
          href: `${getSiteUrl(req)}/partners/status?ref=${reference}`,
          label: "CHECK MY STATUS",
        }),
      }),
      notifyAdmin("New partner application", `${values.organisationName} (${ROLE_LABELS[values.partnerType]}, ${values.district}, ${values.state}) has applied. Reference ${reference}.`, "/admin/applications", req),
    ]);
    return NextResponse.json({ reference, emailed: mail.sent }, { status: 201 });
  } catch (error) {
    return handleError(error, "Partner application");
  }
}
