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

    if (process.env.SMTP_USER) {
      await sendMail({
        to: adminEmail,
        subject: `[KrisluxECO Support] ${subject} — ${name}`,
        html: htmlBody,
      }).catch((err) => console.error("Support notification email failed:", err));
    }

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
