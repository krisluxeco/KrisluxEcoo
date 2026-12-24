import ApplicationStatus from "./ApplicationStatus";

export const metadata = { title: "Check your partner application", robots: { index: false } };

export default async function ApplicationStatusPage({ searchParams }) {
  const { ref } = await searchParams;
  return <ApplicationStatus initialReference={typeof ref === "string" ? ref.slice(0, 40) : ""} />;
}
