import { BadgeCheck, Building2, ChevronDown, ClipboardCheck, FileText, Gift, Globe2, Hammer, Landmark, PackageSearch, ShieldCheck, Sprout, Store, Users } from "lucide-react";
import Link from "next/link";
import PartnerApplicationForm from "@/components/PartnerApplicationForm";
import { BUSINESS, pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Become a Manufacturing Partner",
  description: "Artisan cooperatives, SHGs, workshops and eco-craft manufacturers can apply to supply KrisluxECO. See the 5 steps and send your catalogue.",
  path: "/partners",
  keywords: ["artisan partnership", "handicraft manufacturer partnership", "eco-craft supplier India"],
});

const serif = { fontFamily: "var(--font-playfair), Georgia, serif" };

const STEPS = [
  [FileText, "Share your details and catalogue", "Fill in the form on this page with your materials, monthly capacity and catalogue.", "You"],
  [PackageSearch, "Screening", "We review product fit, sustainability, design quality and B2B pricing.", "Sourcing team"],
  [ClipboardCheck, "Sample testing", "Shortlisted partners send samples. We test finish, durability, moisture resistance and packaging.", "Quality team"],
  [ShieldCheck, "E-KYC by private invite", "After your samples pass, you get a private link to add your business IDs, GST, PAN and bank details.", "You, on our secure portal"],
  [BadgeCheck, "Final approval", "You receive your partner code and QR tagging standards, and can start receiving RFQs and purchase orders.", "KrisluxECO admin"],
];
const MARKETS = [
  [Building2, "Luxury hotels and wellness spas"],
  [Store, "Artisanal living and retail"],
  [Gift, "Corporate gifting and ESG programmes"],
  [Hammer, "Millwork and acoustic panels"],
  [Globe2, "Buyers across India, and export to the US, UK, UAE and Europe"],
];
const TRUST = [
  [Sprout, "Rooted craft network", "Built around rural livelihoods, river restoration and natural fibre clusters, with a QR Digital Product Passport for each batch."],
  [Landmark, "IIT and IIM ecosystem", "Structured procurement, data-backed quality control and governance, supported by talent and mentorship from premier institutions."],
  [Users, "Founding team oversight", "Our leadership is directly involved, with clear written quality and payment terms."],
  [ShieldCheck, "Your identity stays protected", "Buyers see a partner code, not your factory name. E-KYC records stay inside our private admin system."],
];
const FAQS = [
  ["Is there a registration fee?", "No payment is asked for when you apply on this page."],
  ["How are samples tested?", "If you are shortlisted, we email you which samples to send and where. Our quality team checks finish, durability, moisture resistance, packaging and specifications."],
  ["When is E-KYC required?", "Only after your samples pass. We email you a private link. Please do not send GST, PAN or bank documents before that."],
  ["How do payments work?", "Quality and payment terms are given in writing with each order. We pay to the bank account you add in E-KYC."],
];

const Heading = ({ children, light }) => <h2 className={`text-[1.75rem] sm:text-4xl leading-tight text-balance ${light ? "text-white" : "text-[#1C1C1A]"}`} style={serif}>{children}</h2>;

export default function PartnersPage() {
  return (
    <main className="bg-[#FAF7F2] text-[#1C1C1A] text-base leading-relaxed">
      <section className="bg-[#0D140F] text-[#FAF8F5] px-5 pt-36 pb-16 lg:pt-52 lg:pb-24">
        <div className="max-w-6xl mx-auto">
          <h1 className="text-[2.25rem] sm:text-5xl lg:text-6xl leading-[1.1] max-w-4xl text-balance" style={serif}>Take Your Craft to Luxury Hotels, Corporate Buyers &amp; Global Markets</h1>
          <p className="mt-5 max-w-2xl text-lg text-[#FAF8F5]/80">Partner with KrisluxECO. For artisan cooperatives, SHGs, workshops and eco-craft manufacturers across India.</p>
          <div className="mt-8 flex flex-col sm:flex-row gap-3">
            <a href="#apply" className="min-h-12 px-7 inline-flex items-center justify-center rounded-lg bg-[#C29B5D] hover:bg-[#D4AD6F] text-[#0D140F] font-semibold">Start Partner Application</a>
            <a href="/partner-guideline.pdf" download className="min-h-12 px-7 inline-flex items-center justify-center rounded-lg border border-white/30 hover:border-white font-semibold">Download Guideline PDF</a>
          </div>
        </div>
      </section>

      <section id="process" className="scroll-mt-32 px-5 py-16 lg:py-24">
        <div className="max-w-6xl mx-auto">
          <Heading>How partnership works</Heading>
          <ol className="mt-10 grid lg:grid-cols-5 gap-x-6">
            {STEPS.map(([Icon, title, text, owner], i) => (
              <li key={title} className="relative flex lg:block gap-4 pb-8 last:pb-0 lg:pb-0">
                {i < STEPS.length - 1 && <span aria-hidden="true" className="absolute bg-[#CFC4B4] left-6 top-12 bottom-0 w-px lg:left-12 lg:-right-6 lg:top-6 lg:bottom-auto lg:w-auto lg:h-px" />}
                <span className="relative shrink-0 w-12 h-12 rounded-full bg-[#1E4632] text-white text-lg font-semibold flex items-center justify-center">{i + 1}</span>
                <div className="lg:mt-5">
                  <h3 className="font-semibold text-lg leading-snug flex items-start gap-2"><Icon size={20} className="shrink-0 mt-0.5 text-[#4A6741]" aria-hidden="true" />{title}</h3>
                  <p className="mt-1.5 text-[#4A4540]">{text}</p>
                  <p className="mt-1.5 text-sm text-[#6B6560]">Done by: {owner}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="px-5 py-16 lg:py-24 bg-[#1E4632] text-white">
        <div className="max-w-6xl mx-auto grid lg:grid-cols-[1fr_1.4fr] gap-10">
          <div>
            <Heading light>Who buys through KrisluxECO</Heading>
            <p className="mt-4 text-white/80">You reach these buyers without spending on your own marketing or sales team.</p>
          </div>
          <ul className="divide-y divide-white/20 border-y border-white/20">
            {MARKETS.map(([Icon, label]) => <li key={label} className="py-4 flex items-center gap-4 text-lg"><Icon size={24} className="shrink-0 text-[#E3C48F]" aria-hidden="true" />{label}</li>)}
          </ul>
        </div>
      </section>

      <section className="px-5 py-16 lg:py-24">
        <div className="max-w-6xl mx-auto">
          <Heading>Why partner with us</Heading>
          <ul className="mt-10 grid sm:grid-cols-2 gap-x-12 gap-y-9">
            {TRUST.map(([Icon, title, text]) => <li key={title} className="flex gap-4"><Icon size={28} className="shrink-0 text-[#4A6741]" aria-hidden="true" /><div><h3 className="font-semibold text-lg">{title}</h3><p className="mt-1 text-[#4A4540]">{text}</p></div></li>)}
          </ul>
        </div>
      </section>

      <section id="apply" className="scroll-mt-32 px-5 py-16 lg:py-24 bg-[#EFE8DC]">
        <div className="max-w-2xl mx-auto">
          <Heading>Submit your organisation and catalogue</Heading>
          <p className="mt-3 mb-8 text-[#4A4540]">Four short parts. You do not need an account. Already applied? <Link href="/partners/status" className="font-semibold text-[#1E4632] underline">Check your status</Link>.</p>
          <PartnerApplicationForm />
        </div>
      </section>

      <section className="px-5 py-16 lg:py-24">
        <div className="max-w-2xl mx-auto">
          <Heading>Questions partners ask</Heading>
          <div className="mt-8 divide-y divide-[#CFC4B4] border-y border-[#CFC4B4]">
            {FAQS.map(([q, a]) => (
              <details key={q} className="group">
                <summary className="min-h-12 py-3.5 flex items-center justify-between gap-4 cursor-pointer font-semibold list-none [&::-webkit-details-marker]:hidden">{q}<ChevronDown size={20} className="shrink-0 group-open:rotate-180" aria-hidden="true" /></summary>
                <p className="pb-5 text-[#4A4540]">{a}</p>
              </details>
            ))}
          </div>
          <p className="mt-8">Need help? <a className="font-semibold text-[#1E4632] underline" href={`${BUSINESS.whatsapp}?text=${encodeURIComponent("Hello KrisluxECO, I have a question about becoming a partner.")}`} target="_blank" rel="noopener noreferrer">WhatsApp us</a> or email <a className="font-semibold text-[#1E4632] underline break-words" href={`mailto:${BUSINESS.email}`}>{BUSINESS.email}</a>.</p>
        </div>
      </section>
    </main>
  );
}
