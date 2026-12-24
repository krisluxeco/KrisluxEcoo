import { NextResponse } from "next/server";
import crypto from "crypto";
import connectDb from "@/lib/db";
import Quote from "@/models/quote.model";
import User from "@/models/user.model";
import { PRODUCTION_SCOPE } from "@/lib/orderViews";
import { fail, handleError } from "@/lib/apiError";
import { escapeHtml, getSiteUrl, sendMail, simpleEmail } from "@/lib/mailer";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const digest = (v) => crypto.createHash("sha256").update(String(v)).digest();

// Runs daily (vercel.json). Emails the admin and the manufacturer once per order that misses its dispatch deadline.
export async function GET(req) {
  try {
    const secret = process.env.CRON_SECRET;
    if (!secret) return fail("CRON_SECRET is not configured.", 503);
    if (!crypto.timingSafeEqual(digest(req.headers.get("authorization") || ""), digest(`Bearer ${secret}`))) return fail("Unauthorized", 401);

    await connectDb();
    const orders = await Quote.find({
      $and: [
        PRODUCTION_SCOPE,
        { slaDispatchDeadline: { $lt: new Date() }, currentStage: { $nin: ["dispatched", "delivered"] }, lateAlertedAt: null, disputeFrozen: { $ne: true } },
      ],
    })
      .select("manufacturerPoCode slaDispatchDeadline assignedManufacturer")
      .sort({ slaDispatchDeadline: 1 })
      .limit(50)
      .lean();
    if (!orders.length) return NextResponse.json({ late: 0, alerted: 0 });

    const site = getSiteUrl(req);
    const day = (d) => new Date(d).toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", day: "numeric", month: "short" });
    if (process.env.ADMIN_EMAIL) {
      const title = `${orders.length} order${orders.length > 1 ? "s" : ""} past the dispatch date`;
      const mail = await sendMail({
        to: process.env.ADMIN_EMAIL,
        subject: title,
        html: simpleEmail({
          title,
          body: orders.map((o) => `${escapeHtml(o.manufacturerPoCode)}: due ${day(o.slaDispatchDeadline)}`).join("<br/>"),
          href: `${site}/admin/production?view=overdue`,
          label: "OPEN LATE ORDERS",
        }),
      });
      // Nothing is marked, so the next run tries again.
      if (!mail.sent) return fail("The admin email could not be sent.", 502);
    }

    const vendors = await User.find({ _id: { $in: orders.map((o) => o.assignedManufacturer).filter(Boolean) } }).select("email").lean();
    const emailOf = Object.fromEntries(vendors.map((v) => [String(v._id), v.email]));
    const results = await Promise.all(
      orders.map(async (o) => {
        const to = emailOf[String(o.assignedManufacturer)];
        if (to) {
          await sendMail({
            to,
            subject: `Order ${o.manufacturerPoCode} is late`,
            html: simpleEmail({
              title: "This order is past its dispatch date",
              body: `Purchase order <strong>${escapeHtml(o.manufacturerPoCode)}</strong> was due on ${day(o.slaDispatchDeadline)}. Please finish it, or tell KrisluxECO when it will be ready.`,
              href: `${site}/manufacturer`,
              label: "OPEN MY ORDERS",
            }),
          });
        }
        return Quote.updateOne({ _id: o._id }, { $set: { lateAlertedAt: new Date() } });
      })
    );
    return NextResponse.json({ late: orders.length, alerted: results.length });
  } catch (error) {
    return handleError(error, "Late order alerts");
  }
}
