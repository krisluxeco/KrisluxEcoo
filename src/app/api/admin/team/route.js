import { NextResponse } from "next/server";
import Team from "@/models/team.model";
import { requireAdmin } from "@/lib/adminAuth";
import { getTeam } from "@/lib/team";
import { fail, handleError } from "@/lib/apiError";
import { text } from "@/lib/supplyChain";

export const dynamic = "force-dynamic";

const okImage = (url) => /^\/our_team\/[\w.-]+$/.test(url) || url.startsWith("https://res.cloudinary.com/");
const okLink = (url) => !url || (/^https?:\/\//i.test(url) && URL.canParse(url));
const okEmail = (v) => !v || /^[^\s@?&]+@[^\s@?&]+\.[^\s@?&]+$/.test(v);

/** Saves only if nobody else saved since this admin loaded the list. */
const store = async (version, items) => {
  if (!version) {
    try {
      await Team.create({ items });
      return true;
    } catch (err) {
      if (err.code === 11000) return false;
      throw err;
    }
  }
  return Boolean(await Team.findOneAndUpdate({ key: "default", version }, { $set: { items }, $inc: { version: 1 } }));
};

export async function GET() {
  try {
    const denied = await requireAdmin();
    if (denied) return denied;
    return NextResponse.json(await getTeam());
  } catch (error) {
    return handleError(error, "Team");
  }
}

// PUT { version, items }: add, edit, hide, reorder and delete.
export async function PUT(req) {
  try {
    const denied = await requireAdmin();
    if (denied) return denied;
    const { version, items } = await req.json();
    if (!Array.isArray(items) || items.length > 60 || !Number.isInteger(version)) return fail("Invalid request.");
    const clean = items.map((i) => ({
      name: text(i?.name, 60),
      role: text(i?.role, 60),
      university: text(i?.university, 60),
      badge: text(i?.badge, 60),
      image: text(i?.image, 500),
      photoTop: i?.photoTop === true,
      linkedin: text(i?.linkedin, 500),
      instagram: text(i?.instagram, 500),
      email: text(i?.email, 120),
      active: i?.active !== false,
    }));
    if (clean.some((i) => !i.name || !i.role)) return fail("Write a name and a role.");
    const names = clean.map((i) => i.name.toLowerCase());
    if (new Set(names).size !== names.length) return fail("This name is already in the team.");
    if (clean.some((i) => !okImage(i.image))) return fail("Upload the photo again.");
    if (clean.some((i) => !okLink(i.linkedin) || !okLink(i.instagram))) return fail("LinkedIn and Instagram links must start with https://");
    if (clean.some((i) => !okEmail(i.email))) return fail("Check the email address.");
    await getTeam(); // connects to the database
    if (!(await store(version, clean))) return fail("Someone else changed the team. It is refreshed now, please try again.", 409);
    return NextResponse.json(await getTeam());
  } catch (error) {
    return handleError(error, "Team save");
  }
}
