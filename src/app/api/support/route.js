import { NextResponse } from "next/server";
import connectDb from "@/lib/db";
import Email from "@/models/Email.model";
import { sendMail } from "@/lib/mailer";

export async function POST(req) {
  try {
    const body = await req.json();
    const name = typeof body.name === "string" ? body.name.trim() : "";
    const email = typeof body.email === "string" ? body.email.trim() : "";
    const phone = typeof body.phone === "string" ? body.phone.trim() : "";
    const subject = typeof body.subject === "string" ? body.subject.trim() : "General Support Inquiry";
    const message = typeof body.message === "string" ? body.message.trim() : "";

    if (!name || !email || !message) {
      return NextResponse.json(
        { error: "Name, email, and message are required." },
        { status: 400 }
      );
    }

    await connectDb();

    const adminEmail = process.env.ADMIN_EMAIL || "infokrisluxeco@gmail.com";
    const htmlBody = `
      <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #1C1C1A;">
        <h3 style="margin-bottom: 8px;">New Support Inquiry</h3>
        <p><strong>Name:</strong> ${name}</p>
        <p><strong>Email:</strong> ${email}</p>
        <p><strong>Phone:</strong> ${phone || "Not provided"}</p>
        <p><strong>Subject:</strong> ${subject}</p>
        <hr style="border: none; border-top: 1px solid #E8DDD0; margin: 16px 0;" />
        <p style="white-space: pre-wrap;">${message}</p>
      </div>
    `;

    await Email.create({
      senderName: name,
      senderEmail: email,
      recipientEmail: adminEmail,
      subject: `[Support] ${subject}`,
      body: htmlBody,
      folder: "inbox",
      isRead: false,
    });

    await Promise.all([
      sendMail({
        to: adminEmail,
        subject: `[KrisluxECO Support] ${subject} — ${name}`,
        html: htmlBody,
      }),
      sendMail({
        to: email,
        subject: `Thank you for contacting KrisluxECO — ${subject}`,
        html: `
          <div style="font-family: Georgia, 'Times New Roman', serif; max-width: 560px; margin: 0 auto; background: #FAF7F2; padding: 36px 32px; border-radius: 10px; color: #1C1C1A;">
            <p style="font-size: 22px; font-weight: bold; margin: 0 0 20px;">
              Krislux<span style="color: #C29B5D;">ECO</span>
            </p>
            <h2 style="color: #4A6741; font-size: 22px; margin: 0 0 14px;">
              Thank you, ${name}
            </h2>
            <p style="font-size: 14px; line-height: 1.65;">
              We have received your support request regarding <strong>${subject}</strong>. Our concierge team is reviewing your message and will get back to you within 24 business hours.
            </p>
            <div style="background: #ffffff; border: 1px solid #EAE3D6; border-radius: 8px; padding: 14px 16px; margin: 20px 0; font-family: Arial, sans-serif; font-size: 13px; color: #424843;">
              <strong style="color: #1C1C1A;">Your Message:</strong><br/>
              <span style="white-space: pre-wrap;">${message}</span>
            </div>
            <p style="font-size: 12px; color: #7A7369; margin-top: 24px;">
              Need urgent assistance? Call us at <strong>+91 8893460358</strong> or email <strong>infokrisluxeco@gmail.com</strong>.<br/><br/>
              Warm regards,<br/>
              <strong>Krislux Eco Private Limited</strong>
            </p>
          </div>
        `,
      }),
    ]);

    return NextResponse.json(
      { message: "Your support request has been received. We will respond shortly." },
      { status: 201 }
    );
  } catch (error) {
    console.error("Support submission error:", error);
    return NextResponse.json(
      { error: "Failed to submit support request." },
      { status: 500 }
    );
  }
}
