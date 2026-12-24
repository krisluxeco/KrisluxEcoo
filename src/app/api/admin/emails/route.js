import { requireAdmin } from "@/lib/adminAuth";
import { NextResponse } from "next/server";
import connectDb from "@/lib/db";
import Email from "@/models/Email.model";
import { sendMail } from "@/lib/mailer";

export async function GET(req) {
  const denied = await requireAdmin();
  if (denied) return denied;

  try {
    await connectDb();

    // Get URL parameters
    const url = new URL(req.url);
    const folder = url.searchParams.get("folder") || "inbox";
    const page = parseInt(url.searchParams.get("page")) || 1;
    const limit = parseInt(url.searchParams.get("limit")) || 20;
    const skip = (page - 1) * limit;

    let query = { folder };
    if (folder === "starred") {
      query = { isStarred: true };
    }

    // Fetch emails
    const emails = await Email.find(query)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit);

    // Count total for pagination
    const total = await Email.countDocuments(query);

    // Count unread in inbox
    const unreadCount = await Email.countDocuments({ folder: "inbox", isRead: false });

    return NextResponse.json({
      success: true,
      data: emails,
      pagination: {
        total,
        page,
        pages: Math.ceil(total / limit),
      },
      unreadCount,
    });
  } catch (error) {
    console.error("Error fetching emails:", error);
    return NextResponse.json({ success: false, error: "Failed to fetch emails" }, { status: 500 });
  }
}

export async function POST(req) {
  const denied = await requireAdmin();
  if (denied) return denied;

  try {
    await connectDb();
    const { to, subject, body } = await req.json();

    if (!to || !subject || !body) {
      return NextResponse.json({ success: false, error: "Missing required fields" }, { status: 400 });
    }

    const adminEmail = process.env.ADMIN_EMAIL || "infokrisluxeco@gmail.com";
    const adminName = "KrisluxECO Admin";

    // Listed under Sent only when it really went out.
    const { sent, error } = await sendMail({ to, subject, html: body });
    if (!sent) return NextResponse.json({ success: false, error: error || "The email service refused it" }, { status: 502 });

    const newEmail = await Email.create({
      senderName: adminName,
      senderEmail: adminEmail,
      recipientEmail: to,
      subject,
      body,
      folder: "sent",
      isRead: true, // Sent emails are implicitly read by the sender
    });

    return NextResponse.json({ success: true, data: newEmail });
  } catch (error) {
    console.error("Error sending email:", error);
    return NextResponse.json({ success: false, error: "Failed to send email" }, { status: 500 });
  }
}
