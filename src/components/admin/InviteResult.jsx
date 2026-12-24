"use client";

import { useState } from "react";
import { btn, input } from "./ui";

/** Shown after an invite: whether the email went out, and the link to share by hand if it did not. */
export default function InviteResult({ emailed, inviteUrl, email }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(inviteUrl);
      setCopied(true);
    } catch { /* the link is visible and can be copied by hand */ }
  };
  return (
    <div className={`p-3 rounded-lg border text-sm space-y-2 ${emailed ? "bg-emerald-50 border-emerald-200 text-emerald-900" : "bg-amber-50 border-amber-300 text-amber-900"}`} role="status">
      <p>{emailed ? `Invite emailed to ${email}.` : `The email to ${email} could not be sent. Share this private link with the partner yourself.`} It works once, for 48 hours.</p>
      <div className="flex gap-2">
        <input readOnly value={inviteUrl} aria-label="Private invite link" onFocus={(e) => e.target.select()} className={`${input} flex-1 min-w-0`} />
        <button type="button" onClick={copy} className={btn.ghost}>{copied ? "Copied" : "Copy link"}</button>
      </div>
    </div>
  );
}
