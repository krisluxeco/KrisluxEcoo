import SustainabilityClient from "./SustainabilityClient";
import { getImpact } from "@/lib/impact";

export const dynamic = "force-dynamic"; // same live estimates as the homepage

export default async function SustainabilityPage() {
  const impact = await getImpact().catch((err) => {
    console.error("Sustainability page impact:", err);
    return null; // the page still opens, without the impact numbers
  });
  return <SustainabilityClient impact={impact} />;
}
