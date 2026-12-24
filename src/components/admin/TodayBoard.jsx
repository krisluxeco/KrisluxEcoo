"use client";

import Link from "next/link";
import { ArrowRight, CheckCircle2, ChevronRight } from "lucide-react";

const run = (view) => `/admin/production?view=${view}`;

// In the order the work happens. `bad` ones are shown first.
const TASKS = [
  ["disputes", "Problem to solve", "Payments are on hold until you decide", run("disputes"), "Solve", true],
  ["delivery_issue", "Delivery failed or returned", "Call the courier and the buyer", run("delivery_issue"), "Solve", true],
  ["overdue", "Late order", "Past the target or dispatch date", run("overdue"), "Check", true],
  ["pending", "New request", "Send a price to the buyer", "/admin/orders?status=Pending", "Send price"],
  ["designs", "Custom design request", "Review it and reply", "/admin/custom-designs?status=Pending", "Review"],
  ["applications", "New partner application", "Screen the products and catalogue", "/admin/applications?status=applied", "Screen"],
  ["invites_due", "Samples passed", "Send the private KYC invite", "/admin/applications?status=passed", "Invite"],
  ["kyc_review", "Partner waiting for KYC", "Check the documents", "/admin/kyc", "Review"],
  ["brief", "Buyer notes to check", "Remove names and logos before the manufacturer sees them", run("brief"), "Check"],
  ["unassigned", "Order without manufacturer", "Choose who makes it", run("unassigned"), "Assign"],
  ["terms", "Payment terms not set", "The manufacturer cannot accept yet", run("terms"), "Set terms"],
  ["waiting_accept", "Manufacturer has not accepted", "Remind them on WhatsApp", run("waiting_accept"), "Remind"],
  ["qc_review", "Quality check to approve", "Look at the photo, weight and seal", run("qc_review"), "Approve"],
  ["ready", "Packed, ready to send", "Book a courier or driver", run("ready"), "Send"],
  ["invoice_due", "Tax invoice to issue", "Goods are packed or sent", run("invoice_due"), "Issue"],
  ["payout_due", "Payment to make", "Pay the manufacturer, then add the bank reference", run("payout_due"), "Pay"],
  ["verify_pending", "Buyer has not checked delivery", "Ask them to verify", run("verify_pending"), "Ask"],
  ["leads", "New B2B lead", "Call or reply", "/admin/leads", "Open"],
  ["catalogs", "Older partner catalogue", "Review the PDF", "/admin/catalogs?status=Pending", "Review"],
];

const FLOW = [
  ["pending", "New request", "/admin/orders?status=Pending"],
  ["quoted", "Price sent", "/admin/orders?status=Quoted"],
  ["received", "Approved", run("received")],
  ["in_production", "Being made", run("in_production")],
  ["ready", "Packed", run("ready")],
  ["shipped", "On the way", run("shipped")],
  ["delivered", "Delivered", run("delivered")],
  ["success", "Successful", run("success")],
];

/** Where every order is, and what the admin has to do now. */
export default function TodayBoard({ counts }) {
  const tasks = TASKS.filter(([key]) => counts[key] > 0);
  return (
    <div className="space-y-4">
      <nav aria-label="Order steps" className="bg-white border border-[#E8DDD0] rounded-xl grid grid-cols-4 xl:grid-cols-8 overflow-hidden">
        {FLOW.map(([key, label, href], i) => (
          <Link key={key} href={href} className="relative px-3 py-2.5 hover:bg-[#FAF7F2] border-[#F0E9DF] border-r border-b xl:border-b-0">
            <span className={`block text-xl font-bold tabular-nums ${counts[key] ? "text-[#4A6741]" : "text-[#8A8178]"}`}>{counts[key]}</span>
            <span className="block text-xs sm:text-sm text-[#4A4540]">{label}</span>
            {i < FLOW.length - 1 && <ChevronRight size={14} className="hidden xl:block absolute right-1 top-1/2 -translate-y-1/2 text-[#C29B5D]" />}
          </Link>
        ))}
      </nav>

      <section aria-label="To do now">
        <h2 className="font-semibold mb-2">To do now</h2>
        {tasks.length === 0 ? (
          <p className="bg-white border border-[#E8DDD0] rounded-xl p-5 flex items-center gap-2 text-sm"><CheckCircle2 size={18} className="text-[#4A6741]" /> Nothing is waiting for you.</p>
        ) : (
          <ul className="grid sm:grid-cols-2 xl:grid-cols-3 gap-2.5">
            {tasks.map(([key, label, text, href, action, bad]) => (
              <li key={key}>
                <Link href={href} className={`group h-full flex items-center gap-3 rounded-xl border px-3 py-2.5 ${bad ? "bg-rose-50 border-rose-200 hover:border-rose-400" : "bg-white border-[#E8DDD0] hover:border-[#4A6741]"}`}>
                  <span className={`shrink-0 min-w-9 h-9 px-2 rounded-lg flex items-center justify-center font-bold tabular-nums ${bad ? "bg-rose-700 text-white" : "bg-[#4A6741]/10 text-[#4A6741]"}`}>{counts[key]}</span>
                  <span className="min-w-0 flex-1"><span className="block text-sm font-semibold">{label}</span><span className="block text-xs text-[#6B6560]">{text}</span></span>
                  <span className={`shrink-0 text-sm font-semibold inline-flex items-center gap-1 ${bad ? "text-rose-800" : "text-[#4A6741]"}`}>{action} <ArrowRight size={14} className="group-hover:translate-x-0.5 transition-transform" /></span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
