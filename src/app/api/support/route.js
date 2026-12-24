import { NextResponse } from "next/server";
import connectDb from "@/lib/db";
import Email from "@/models/Email.model";
import { escapeHtml, sendMail } from "@/lib/mailer";
import { rateLimiter } from "@/lib/rateLimit";
import { fail } from "@/lib/apiError";
import { EMAIL_RE } from "@/lib/partnerApplication";

const limited = rateLimiter(5, 10 * 60 * 1000);
const str = (v, max) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const oneLine = (v, max) => str(v, max).replace(/\s+/g, " ");

export async function POST(req) {
  try {
    const body = await req.json();
    const name = oneLine(body.name, 100);
    const email = str(body.email, 120);
    const phone = oneLine(body.phone, 30);
    const subject = oneLine(body.subject, 150) || "General Support Inquiry";
    const message = str(body.message, 5000);

    if (!name || !email || !message) return fail("Name, email, and message are required.");
    if (!EMAIL_RE.test(email) || /[<>,;"]/.test(email)) return fail("Please enter a valid email address.");
    if (limited(req)) return fail("Too many messages. Please wait a few minutes and try again.", 429);

    await connectDb();
    const adminEmail = process.env.ADMIN_EMAIL || "infokrisluxeco@gmail.com";

    // The admin inbox shows plain text.
    await Email.create({
      senderName: name,
      senderEmail: email,
      recipientEmail: adminEmail,
      subject: `[Support] ${subject}`,
      body: `Name: ${name}\nEmail: ${email}\nPhone: ${phone || "Not provided"}\nSubject: ${subject}\n\n${message}`,
      folder: "inbox",
      isRead: false,
    });

    await Promise.all([
      sendMail({
        to: adminEmail,
        subject: `[KrisluxECO Support] ${subject} — ${name}`,
        html: `
          <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #1C1C1A;">
            <h3 style="margin-bottom: 8px;">New Support Inquiry</h3>
            <p><strong>Name:</strong> ${escapeHtml(name)}</p>
            <p><strong>Email:</strong> ${escapeHtml(email)}</p>
            <p><strong>Phone:</strong> ${escapeHtml(phone || "Not provided")}</p>
            <p><strong>Subject:</strong> ${escapeHtml(subject)}</p>
            <hr style="border: none; border-top: 1px solid #E8DDD0; margin: 16px 0;" />
            <p style="white-space: pre-wrap;">${escapeHtml(message)}</p>
          </div>`,
      }),
      // Anyone can type any address here, so this email repeats nothing the visitor wrote.
      // Otherwise the form could be used to send a stranger's text under our name.
      sendMail({
        to: email,
        subject: "Thank you for contacting KrisluxECO",
        html: `
          <div style="font-family: Georgia, 'Times New Roman', serif; max-width: 560px; margin: 0 auto; background: #FAF7F2; padding: 36px 32px; border-radius: 10px; color: #1C1C1A;">
            <p style="font-size: 22px; font-weight: bold; margin: 0 0 20px;">Krislux<span style="color: #C29B5D;">ECO</span></p>
            <h2 style="color: #4A6741; font-size: 22px; margin: 0 0 14px;">Thank you for writing to us</h2>
            <p style="font-size: 14px; line-height: 1.65;">
              We have received your support request. Our concierge team is reviewing your message and will get back to you within 24 business hours.
            </p>
            <p style="font-size: 12px; color: #7A7369; margin-top: 24px;">
              Need urgent assistance? Call us at <strong>+91 8893460358</strong> or email <strong>info@krisluxeco.com</strong>.<br/><br/>
              Warm regards,<br/>
              <strong>Krislux Eco Private Limited</strong>
            </p>
          </div>`,
      }),
    ]);

    return NextResponse.json({ message: "Your support request has been received. We will respond shortly." }, { status: 201 });
  } catch (error) {
    if (error instanceof SyntaxError) return fail("Invalid request.");
    console.error("Support submission error:", error);
    return fail("Failed to submit support request.", 500);
  }
}
