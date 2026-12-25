import Link from "next/link";

/** Required tick box for wholesale and quote forms. The browser blocks the submit until it is ticked. */
export default function TradePolicyCheckbox() {
  return (
    <label className="flex items-start gap-3 text-xs leading-relaxed text-[#5C554C] cursor-pointer">
      <input required type="checkbox" name="tradePolicy" className="mt-0.5 w-4 h-4 shrink-0 accent-[#4A6741]" />
      <span>
        All wholesale orders are governed by our{" "}
        {/* New tab, so a half-filled form is not lost. */}
        <Link href="/claims-returns-cancellation-policy" target="_blank" className="font-semibold text-[#4A6741] underline underline-offset-2">
          B2B Claims, Returns &amp; Cancellation Policy
        </Link>
        .
      </span>
    </label>
  );
}
