"use client";

import Link from "next/link";
import { BadgeCheck, Clock, FileCheck2, ShieldAlert, ShieldQuestion } from "lucide-react";
import { DOC_KINDS } from "@/lib/kycValidation";
import { ROLE_LABELS } from "@/lib/roles";
import { Card, day, primary, secondary } from "./ui";

const STATE = {
  approved: [BadgeCheck, "text-emerald-800", "Verified business", "KrisluxECO has checked your documents."],
  review: [Clock, "text-amber-800", "Being checked", "KrisluxECO is checking your documents. We will email you."],
  rejected: [ShieldAlert, "text-rose-700", "Changes needed", ""],
  suspended: [ShieldAlert, "text-rose-700", "Account suspended", "Contact KrisluxECO for help."],
  not_submitted: [ShieldQuestion, "text-[#6B6560]", "Not verified yet", "Add your GST and business details if you buy for a company."],
};

/** Business (KYC) details. Read-only here: changes go through the KYC form and review. */
export default function VerificationCard({ kyc }) {
  // Older personal accounts have nothing to verify.
  if (kyc.accountType === "customer" && kyc.state === "not_submitted") return null;
  const [Icon, tone, title, text] = STATE[kyc.state] || STATE.not_submitted;
  const d = kyc.kycDocs;
  const rows = [
    ["Business name", kyc.companyName], ["Registered as", kyc.role === "user" ? "" : ROLE_LABELS[kyc.role]], ["Partner code", kyc.maskedCode],
    ["Business email", d.email], ["GSTIN / tax ID", d.gstin], ["PAN", d.pan], ["IEC", d.iecCode], ["Address", d.address], ["Bank account", d.bank.accountNumber && `ending ${d.bank.accountNumber.slice(-4)}`], ["Submitted", day(d.submittedAt)],
  ].filter(([, v]) => v);

  return (
    <Card title="Business details">
      <div className="flex gap-3">
        <Icon size={22} className={`shrink-0 mt-0.5 ${tone}`} />
        <div>
          <p className={`font-semibold ${tone}`}>{title}</p>
          <p className="text-sm text-[#6B6560]">{kyc.state === "rejected" ? d.rejectionReason || "Please check your details and send them again." : text}</p>
        </div>
      </div>
      {kyc.state !== "not_submitted" && rows.length > 0 && (
        <dl className="text-sm divide-y divide-[#F0E9DF] border-y border-[#F0E9DF]">
          {rows.map(([k, v]) => <div key={k} className="py-2 flex justify-between gap-6"><dt className="text-[#6B6560] shrink-0">{k}</dt><dd className="font-medium text-right break-words min-w-0">{v}</dd></div>)}
        </dl>
      )}
      {d.files.length > 0 && (
        <ul className="text-sm space-y-1.5">
          {d.files.map((f) => <li key={f.kind} className="flex items-center gap-2"><FileCheck2 size={15} className="text-[#4A6741] shrink-0" /> {DOC_KINDS[f.kind] || f.kind}</li>)}
        </ul>
      )}
      {kyc.state === "approved" && <p className="text-sm text-[#6B6560]">To change verified details, <Link href="/user/contact-support" className="font-semibold text-[#4A6741] hover:underline">contact KrisluxECO</Link>.</p>}
      {kyc.state === "not_submitted" && <Link href="/onboarding/kyc" className={secondary}>Verify my business</Link>}
      {kyc.state === "rejected" && <Link href="/onboarding/kyc" className={primary}>Fix and send again</Link>}
      {kyc.state === "review" && <Link href="/onboarding/kyc" className={secondary}>View or edit my KYC</Link>}
    </Card>
  );
}
