import { NextResponse } from "next/server";
import connectDb from "@/lib/db";
import Email from "@/models/Email.model";
import { fail, handleError } from "@/lib/apiError";
import { EMAIL_RE } from "@/lib/partnerApplication";
import { rateLimiter } from "@/lib/rateLimit";
import { text } from "@/lib/supplyChain";

const limited = rateLimiter(5, 10 * 60 * 1000);
const NO_REPLY = "no-email@feedback.invalid"; // the inbox needs an address

/** Public feedback. Saved to the admin inbox. */
export async function POST(req) {
  try {
    const body = await req.json();
    // Hidden field that only bots fill in.
    if (body.website_url) return fail("Could not send your feedback. Please try again.");
    const rating = Number(body.rating);
    const message = text(body.message, 2000);
    const name = text(body.name, 80) || "Website visitor";
    const email = text(body.email, 120).toLowerCase();
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) return fail("Choose a star rating.");
    if (!message) return fail("Write a short message.");
    if (email && !EMAIL_RE.test(email)) return fail("Enter a valid email address, or leave it empty.");
    if (limited(req)) return fail("Too many messages. Please try again in a few minutes.", 429);

    await connectDb();
    await Email.create({
      senderName: name,
      senderEmail: email || NO_REPLY,
      recipientEmail: process.env.ADMIN_EMAIL || "info@krisluxeco.com",
      subject: `[Feedback] ${rating} of 5 stars`,
      // The inbox shows plain text.
      body: `Rating: ${rating} of 5\nName: ${name}\nEmail: ${email || "Not given"}\n\n${message}`,
      folder: "inbox",
    });
    return NextResponse.json({ message: "Thank you for your feedback." }, { status: 201 });
  } catch (error) {
    return handleError(error, "Feedback");
  }
}
