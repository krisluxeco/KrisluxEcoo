import { NextResponse } from "next/server";
import crypto from "crypto";
import bcrypt from "bcryptjs";
import connectDb from "@/lib/db";
import User from "@/models/user.model";
import { escapeHtml, sendMail } from "@/lib/mailer";
import { rateLimiter } from "@/lib/rateLimit";

const CODE_TTL_MS = 10 * 60 * 1000;
const RESEND_WAIT_MS = 60 * 1000;
const WINDOW_MS = 60 * 60 * 1000;
const MAX_CODES_PER_WINDOW = 5;
const MAX_WRONG_TRIES = 5;

// Per visitor. The limits stored on the account are the ones that stop guessing from many addresses.
const tooManyRequests = rateLimiter(10, 10 * 60 * 1000);
const tooManyTries = rateLimiter(30, 10 * 60 * 1000);

const reply = (message, status = 400) => NextResponse.json({ message }, { status });
const cleanEmail = (v) => (typeof v === "string" ? v.trim().toLowerCase().slice(0, 120) : "");
const hashCode = (userId, code) => crypto.createHmac("sha256", process.env.AUTH_SECRET).update(`reset:${userId}:${code}`).digest("hex");
const same = (a, b) => a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));

// POST { email }: emails a 6-digit code. The answer never reveals whether the account exists.
export async function POST(request) {
  try {
    const email = cleanEmail((await request.json()).email);
    if (!email) return reply("Email is required");
    if (tooManyRequests(request)) return reply("Too many requests. Please wait a few minutes.", 429);

    const sent = NextResponse.json({ success: true, message: "If that email exists, an OTP has been sent." });
    await connectDb();
    const user = await User.findOne({ email }).select("email firstName resetOtpSentAt resetOtpWindowStart resetOtpCount").lean();
    if (!user) return sent;

    const now = Date.now();
    if (user.resetOtpSentAt && now - user.resetOtpSentAt.getTime() < RESEND_WAIT_MS) return sent;
    const sameWindow = user.resetOtpWindowStart && now - user.resetOtpWindowStart.getTime() < WINDOW_MS;
    const count = sameWindow ? user.resetOtpCount || 0 : 0;
    if (count >= MAX_CODES_PER_WINDOW) return sent;

    const otp = String(crypto.randomInt(100000, 1000000));
    // Conditional on the last send time, so parallel requests cannot get around the limit.
    const saved = await User.updateOne(
      { _id: user._id, resetOtpSentAt: user.resetOtpSentAt ?? null },
      {
        $set: {
          resetOtp: hashCode(user._id, otp),
          resetOtpExpires: new Date(now + CODE_TTL_MS),
          resetOtpTries: 0,
          resetOtpSentAt: new Date(now),
          resetOtpWindowStart: sameWindow ? user.resetOtpWindowStart : new Date(now),
          resetOtpCount: count + 1,
        },
      }
    );
    if (!saved.modifiedCount) return sent;

    await sendMail({
      to: user.email,
      subject: "KrisluxECO - Password Reset Verification Code",
      html: `
        <div style="font-family: Arial, sans-serif; max-width: 480px; margin: 0 auto; color: #1C1C1A;">
          <h2 style="color: #4A6741; font-family: Georgia, serif; font-size: 28px;">Password Reset</h2>
          <p>Hello ${escapeHtml(user.firstName)},</p>
          <p>We received a request to reset the password for your KrisluxECO account.</p>
          <p>Your password reset verification code is:</p>
          <div style="background-color: #FAF7F2; border: 1px solid #E8DDD0; padding: 15px 20px; font-size: 24px; font-weight: bold; text-align: center; letter-spacing: 5px; margin: 20px 0; border-radius: 8px;">
            ${otp}
          </div>
          <p>This code will expire in 10 minutes. If you did not request a password reset, please safely ignore this email.</p>
          <br/>
          <p>Warm regards,<br/>The KrisluxECO Team</p>
        </div>
      `,
    });
    return sent;
  } catch (error) {
    if (error instanceof SyntaxError) return reply("Invalid request.");
    console.error("Forgot Password Error:", error);
    return reply("Internal server error", 500);
  }
}

// PUT { email, otp, newPassword }
export async function PUT(request) {
  try {
    const body = await request.json();
    const email = cleanEmail(body.email);
    const otp = typeof body.otp === "string" ? body.otp.trim() : "";
    const { newPassword } = body;
    if (!email || !otp || typeof newPassword !== "string" || !newPassword) return reply("Missing required fields");
    // Same rule as sign-up.
    if (newPassword.length < 6 || newPassword.length > 72) return reply("Password must be 6 to 72 characters!");
    if (tooManyTries(request)) return reply("Too many tries. Please wait a few minutes.", 429);

    // One message for every failure, so nobody can find out which emails have accounts.
    const invalid = () => reply("This code is wrong or has expired. After 5 wrong tries you need a new code.");
    await connectDb();
    // The try is counted before the code is compared, so parallel guesses are counted too.
    const user = await User.findOneAndUpdate(
      { email, resetOtp: { $ne: null }, resetOtpExpires: { $gt: new Date() }, resetOtpTries: { $lt: MAX_WRONG_TRIES } },
      { $inc: { resetOtpTries: 1 } },
      { returnDocument: "after" }
    ).select("resetOtp").lean();
    if (!user || !same(user.resetOtp, hashCode(user._id, otp))) return invalid();

    // Conditional on the code, so it works only once.
    const changed = await User.updateOne(
      { _id: user._id, resetOtp: user.resetOtp },
      { $set: { password: await bcrypt.hash(newPassword, 10), resetOtp: null, resetOtpExpires: null, resetOtpTries: 0 } }
    );
    if (!changed.modifiedCount) return invalid();
    return NextResponse.json({ success: true, message: "Password has been reset successfully." });
  } catch (error) {
    if (error instanceof SyntaxError) return reply("Invalid request.");
    console.error("Reset Password Error:", error);
    return reply("Internal server error", 500);
  }
}
