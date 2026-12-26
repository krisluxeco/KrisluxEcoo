import connectDb from "@/lib/db";
import Team from "@/models/team.model";
import { TEAM } from "@/content/team";

/** { version, items } with hidden people included. Version 0 = never changed by an admin. */
export async function getTeam() {
  await connectDb();
  const saved = await Team.findOne({ key: "default" }).lean();
  return { version: saved?.version || 0, items: saved ? saved.items : TEAM.map((m) => ({ active: true, ...m })) };
}

/** For the About page. */
export const publicTeam = async () => (await getTeam()).items.filter((m) => m.active);
