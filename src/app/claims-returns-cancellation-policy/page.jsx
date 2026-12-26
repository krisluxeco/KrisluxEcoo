import Link from "next/link";
import { getClaimsEmail } from "@/lib/claimsEmail";

export const metadata = {
  title: "B2B Claims, Returns & Cancellation Policy",
  description: "How KrisluxECO handles golden sample approval, damage and defect claims, returns, replacements and cancellations for wholesale and custom orders.",
  alternates: { canonical: "/claims-returns-cancellation-policy" },
};

const h2 = "text-xl font-semibold text-gray-900 mb-3";
const list = "list-disc pl-6 space-y-2";

export default async function ClaimsReturnsCancellationPolicyPage() {
  const claimsEmail = await getClaimsEmail();
  return (
    <div className="bg-white text-gray-900 font-sans min-h-screen pt-40 pb-16 px-6 sm:px-8 lg:px-12">
      <div className="max-w-4xl mx-auto">
        <div className="mb-8">
          <Link href="/" className="text-sm text-gray-500 hover:text-gray-900 underline underline-offset-4">
            &larr; Back to Home
          </Link>
        </div>

        <header className="border-b border-gray-200 pb-8 mb-10">
          <p className="text-xs uppercase tracking-widest text-gray-500 font-medium mb-2">B2B Trade Governance</p>
          <h1 className="text-3xl sm:text-4xl font-bold text-gray-900 mb-4">
            B2B Claims, Returns &amp; Cancellation Policy
          </h1>
          <p className="text-sm text-gray-500">
            Entity: KrisluxECO (Circular Manufacturing &amp; Eco-Luxury Supply Chain) &bull; Effective Date: December 25, 2026
          </p>
        </header>

        <div className="space-y-8 text-base text-gray-700 leading-relaxed">
          <p>
            At <strong>KrisluxECO</strong>, every product is handcrafted from regenerative natural fibers—including water hyacinth, kauna grass, sikki grass, hemp, and plant-based textiles—by rural artisan clusters. Because our goods are made to order for commercial, hospitality, and retail partners, we operate under strict B2B trade terms rather than standard retail return policies.
          </p>

          <section>
            <h2 className={h2}>1. Golden Sample Approval &amp; Handcrafted Variance</h2>
            <ul className={list}>
              <li>
                <strong>Golden Sample Sign-Off:</strong> For all bulk and custom orders, production begins only after the Buyer approves a physical <strong>Golden Sample</strong> (or signed digital specification sheet for standard catalog items). The approved Golden Sample serves as the binding quality benchmark for the entire production run.
              </li>
              <li>
                <strong>Acceptable Natural Variations:</strong> Natural fibers are organic materials harvested across changing seasons. Minor variations in weave tension, fiber thickness, natural hue/tone, and dimensional tolerances within <strong>&plusmn;5%</strong> are inherent characteristics of authentic handwoven goods and <strong>do not constitute manufacturing defects</strong>.
              </li>
            </ul>
          </section>

          <section>
            <h2 className={h2}>2. Returns &amp; Non-Returnable Orders</h2>
            <ul className={list}>
              <li>
                <strong>No General Returns:</strong> We do not accept returns, exchanges, or refunds due to buyer remorse, over-ordering, forecasting errors, or unsold inventory.
              </li>
              <li>
                <strong>Custom &amp; Private-Label Orders:</strong> All custom-sized, dyed, branded, or private-label orders are <strong>strictly non-returnable and non-refundable</strong> once raw material procurement or weaving has commenced.
              </li>
              <li>
                <strong>Sample Orders:</strong> Paid sample kits and single-unit evaluation pieces are final sale and non-returnable. However, sample costs may be credited toward a subsequent confirmed bulk Purchase Order (PO) meeting our Minimum Order Quantity (MOQ), as agreed in your Proforma Invoice.
              </li>
            </ul>
          </section>

          <section>
            <h2 className={h2}>3. Inspection Window &amp; Defect/Damage Claims</h2>
            <p className="mb-3">Buyers must inspect all shipments immediately upon arrival at the designated delivery point.</p>
            <ul className={list}>
              <li>
                <strong>Reporting Window:</strong> Any claim regarding transit damage, moisture exposure, short shipments, or manufacturing defects outside approved tolerances must be submitted in writing to <a href={`mailto:${claimsEmail}`} className="font-semibold text-gray-900 underline">{claimsEmail}</a> within <strong>72 hours (3 business days)</strong> of delivery receipt. Claims submitted after 72 hours will not be eligible for credit or replacement.
              </li>
              <li>
                <strong>Required Evidence:</strong> To process a claim, the Buyer must provide:
                <ol className="list-decimal pl-6 mt-2 space-y-1">
                  <li>Purchase Order (PO) and Invoice number.</li>
                  <li>
                    Clear photographs and/or video showing the outer carton condition (including shipping labels and any visible exterior damage) <strong>before</strong> full unpacking.
                  </li>
                  <li>Detailed photos/videos of the affected items clearly showing the defect or damage.</li>
                  <li>Total quantity of affected units per SKU.</li>
                </ol>
              </li>
              <li>
                <strong>Freight Liability (Incoterms):</strong>
                <ul className="list-[circle] pl-6 mt-2 space-y-1">
                  <li>
                    For <strong>Ex-Works (EXW)</strong> or <strong>FOB</strong> shipments, risk of loss or transit damage transfers to the Buyer once goods are handed over to the Buyer&rsquo;s nominated carrier or loaded onto the vessel. KrisluxECO will assist with documentation for the Buyer&rsquo;s transit insurance claim but is not liable for carrier mishandling.
                  </li>
                  <li>
                    For <strong>CIF / DDP / Door-Delivered</strong> shipments arranged by KrisluxECO, we will file the carrier claim and resolve verified transit damage directly with the Buyer.
                  </li>
                </ul>
              </li>
            </ul>
          </section>

          <section>
            <h2 className={h2}>4. Claim Resolution Process</h2>
            <p className="mb-3">
              Once a valid claim is reviewed and verified by our Quality Assurance team (typically within <strong>5 business days</strong> of receiving complete evidence):
            </p>
            <ul className={list}>
              <li>
                <strong>Replacement Dispatch:</strong> For verified manufacturing defects exceeding an agreed Acceptable Quality Limit (AQL), KrisluxECO will manufacture and ship replacement units at no additional product cost on a mutually agreed timeline.
              </li>
              <li>
                <strong>Credit Note:</strong> If immediate replacement is not feasible due to seasonal fiber availability or project deadlines, KrisluxECO will issue a <strong>Credit Note</strong> equal to the invoice value of the verified defective units, redeemable against future orders.
              </li>
              <li>
                <strong>Return Authorization (RMA):</strong> Do not ship goods back to our facility without a written <strong>Return Merchandise Authorization (RMA)</strong> from KrisluxECO. Unauthorized returns will be refused at the dock.
              </li>
            </ul>
          </section>

          <section>
            <h2 className={h2}>5. Order Cancellation &amp; Modification Policy</h2>
            <ul className={list}>
              <li>
                <strong>Before Production Starts (Within 48 Hours of Advance Payment):</strong> Orders may be canceled or modified within 48 hours of advance payment receipt, provided raw material allocation has not started. Any bank charges or transaction fees incurred will be deducted from the refunded advance.
              </li>
              <li>
                <strong>During Active Production:</strong> If a Buyer requests cancellation after raw material harvesting/procurement or artisan weaving has begun, the advance deposit is <strong>non-refundable</strong>, and the Buyer will be billed for all completed work-in-progress (WIP) and custom materials procured up to the cancellation date.
              </li>
              <li>
                <strong>Post-Completion / Pre-Dispatch:</strong> Once goods have passed final QC and are packed for dispatch, orders cannot be canceled, and the remaining balance payment remains due per the Purchase Order terms.
              </li>
            </ul>
          </section>

          <section>
            <h2 className={h2}>6. Storage &amp; Care Disclaimer</h2>
            <p>
              Natural fiber products must be stored in clean, dry, well-ventilated environments away from prolonged direct moisture or damp floors. KrisluxECO is not liable for mold, mildew, warping, or fiber degradation resulting from improper warehouse storage or humidity exposure after delivery.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
