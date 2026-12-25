import { cache } from "react";
import { notFound } from "next/navigation";
import { Banknote, Briefcase, CalendarDays, Clock, FileText, MapPin, Users } from "lucide-react";
import connectDb from "@/lib/db";
import SiteSettings from "@/models/siteSettings.model";
import Vacancy from "@/models/vacancy.model";
import JobApplyButton from "@/components/JobApplyButton";
import JsonLd from "@/components/JsonLd";
import { openFilter } from "@/lib/careers";
import { breadcrumbJsonLd, noIndexMetadata, pageMetadata } from "@/lib/seo";

// The admin can hide the page or change vacancies at any time.
export const dynamic = "force-dynamic";

const getSettings = cache(async () => {
  await connectDb();
  return SiteSettings.getOrCreate();
});

export async function generateMetadata() {
  const settings = await getSettings();
  if (!settings.showCareers) return noIndexMetadata("Page not found");
  return pageMetadata({
    title: "Careers",
    description: "Open positions at KrisluxECO, makers of handcrafted natural fibre products in Bihar, India. See current vacancies and how to apply.",
    path: "/careers",
    keywords: ["KrisluxECO careers", "KrisluxECO jobs", "handicraft jobs Bihar"],
  });
}

const day = (s) => new Date(s).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const applyStyle = "w-full rounded-md bg-[#4A6741] hover:bg-[#3d5636] text-white py-2.5 text-sm font-semibold transition-colors";

function JobCard({ job }) {
  const facts = [
    [Briefcase, [job.type, job.department].filter(Boolean).join(", ")],
    [MapPin, job.location],
    [Banknote, job.salary],
    [Clock, job.experience],
    [Users, job.openings > 1 && `${job.openings} openings`],
    [CalendarDays, job.lastDate && `Apply by ${day(job.lastDate)}`],
  ].filter(([, text]) => text);
  return (
    <li className="min-w-0 rounded-lg border border-[#E8DDD0] bg-white p-5 sm:p-6">
      <h2 className="text-lg font-semibold break-words">{job.title}</h2>
      <ul className="mt-3 space-y-2 text-sm text-[#4A4540]">
        {facts.map(([Icon, text], i) => <li key={i} className="flex gap-2.5"><Icon size={16} className="mt-0.5 shrink-0 text-[#4A6741]" aria-hidden="true" /><span className="min-w-0 break-words">{text}</span></li>)}
      </ul>
      <details className="mt-4 text-sm leading-relaxed text-[#4A4540]">
        <summary className="cursor-pointer w-fit font-semibold text-[#4A6741]">Job details</summary>
        <p className="mt-3 whitespace-pre-line break-words">{job.description}</p>
        {job.requirements && <><h3 className="mt-4 font-semibold text-[#1C1C1A]">What you need</h3><p className="mt-1 whitespace-pre-line break-words">{job.requirements}</p></>}
        {job.file?.publicId && <a href={`/api/careers/${job._id}/file`} target="_blank" rel="noopener noreferrer" className="mt-4 inline-flex items-center gap-1.5 font-semibold text-[#4A6741] underline underline-offset-4"><FileText size={15} aria-hidden="true" /> Open PDF</a>}
      </details>
      <JobApplyButton vacancyId={String(job._id)} jobTitle={job.title} className={`mt-5 ${applyStyle}`}>Apply</JobApplyButton>
    </li>
  );
}

export default async function CareersPage() {
  const settings = await getSettings();
  if (!settings.showCareers) notFound();
  const jobs = await Vacancy.find(openFilter()).sort({ createdAt: -1 }).lean();

  return (
    <main className="min-h-[70vh] bg-[#FAF7F2] text-[#1C1C1A] pt-24 lg:pt-40 pb-16 px-5 sm:px-6">
      <JsonLd data={breadcrumbJsonLd([{ name: "Home", path: "/" }, { name: "Careers", path: "/careers" }])} />
      <h1 className="sr-only">Careers at KrisluxECO</h1>
      <div className="max-w-6xl mx-auto">
        {jobs.length ? (
          <ul className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5 items-start">{jobs.map((job) => <JobCard key={String(job._id)} job={job} />)}</ul>
        ) : (
          <div className="max-w-sm rounded-lg border border-[#E8DDD0] bg-white p-5 sm:p-6">
            <h2 className="text-lg font-semibold">No open positions right now</h2>
            <p className="mt-2 text-sm text-[#4A4540] leading-relaxed">You can still send us your CV.</p>
            <JobApplyButton className={`mt-5 ${applyStyle}`}>Send your CV</JobApplyButton>
          </div>
        )}
      </div>
    </main>
  );
}
