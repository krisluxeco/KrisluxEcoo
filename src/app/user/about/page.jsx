import AboutClient from "./AboutClient";
import { publicTeam } from "@/lib/team";
import { TEAM } from "@/content/team";

export const dynamic = "force-dynamic"; // team changes in the admin panel show right away

export default async function AboutPage() {
  const team = await publicTeam().catch((err) => {
    console.error("About page team:", err);
    return TEAM.filter((m) => m.active !== false);
  });
  return <AboutClient team={team} />;
}
