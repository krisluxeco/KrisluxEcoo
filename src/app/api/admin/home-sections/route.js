import { NextResponse } from "next/server";
import HomeSection from "@/models/homeSection.model";
import Product from "@/models/product.model";
import CustomDesignConfig from "@/models/customDesignConfig.model";
import { requireAdmin } from "@/lib/adminAuth";
import { getCategories, getFibers } from "@/lib/homeSections";
import { fail, handleError } from "@/lib/apiError";
import { text } from "@/lib/supplyChain";

export const dynamic = "force-dynamic";

const load = async () => {
  const [fibers, categories] = await Promise.all([getFibers(), getCategories()]);
  return { fibers, categories };
};
const same = (a, b) => a.toLowerCase() === b.toLowerCase();
// Other hosts would break the picture component on the public page.
const okImage = (url) => !url || /^\/images\/[\w./-]+$/.test(url) || url.startsWith("https://res.cloudinary.com/");

/** Saves only if nobody else saved since this admin loaded the list. */
const store = async (key, version, items) => {
  if (!version) {
    try {
      await HomeSection.create({ key, items });
      return true;
    } catch (err) {
      if (err.code === 11000) return false;
      throw err;
    }
  }
  return Boolean(await HomeSection.findOneAndUpdate({ key, version }, { $set: { items }, $inc: { version: 1 } }));
};
/** The custom design form keeps its own copy of category names. */
const renameInDesignForm = async (from, to) => {
  const config = await CustomDesignConfig.findOne({ key: "default" });
  if (!config) return;
  const swap = (list) => [...new Set(list.map((c) => (c === from ? to : c)))];
  config.categories = swap(config.categories);
  config.extraCategories = swap(config.extraCategories);
  config.customProducts.forEach((p) => { if (p.category === from) p.category = to; });
  if (!config.categoryOverrides.some((o) => o.category === to)) config.categoryOverrides.forEach((o) => { if (o.category === from) o.category = to; });
  await config.save();
};
const stale = () => fail("Someone else changed this list. It is refreshed now, please try again.", 409);

export async function GET() {
  try {
    const denied = await requireAdmin();
    if (denied) return denied;
    return NextResponse.json(await load());
  } catch (error) {
    return handleError(error, "Home sections");
  }
}

// PUT { key, version, items }: add, edit, hide and reorder. For fibers also delete.
export async function PUT(req) {
  try {
    const denied = await requireAdmin();
    if (denied) return denied;
    const { key, version, items } = await req.json();
    if (!["fibers", "categories"].includes(key) || !Array.isArray(items) || items.length > 60 || !Number.isInteger(version)) return fail("Invalid request.");
    const clean = items.map((i) => ({
      name: text(i?.name, 60),
      image: text(i?.image, 500),
      active: i?.active !== false,
      ...(key === "fibers" ? { localName: text(i?.localName, 60), description: text(i?.description, 400), applications: text(i?.applications, 120) } : {}),
    }));
    if (clean.some((i) => !i.name)) return fail("Write a name.");
    if (clean.some((i, n) => clean.findIndex((x) => same(x.name, i.name)) !== n)) return fail("This name is already in the list.");
    if (clean.some((i) => !okImage(i.image))) return fail("Upload the picture again.");
    if (key === "fibers" && clean.some((i) => !i.image || !i.description)) return fail("Add a picture and a description.");
    if (key === "categories") {
      const names = new Set(clean.map((c) => c.name));
      if ((await getCategories()).items.some((c) => c.total && !names.has(c.name))) return stale();
    } else await getFibers(); // connects to the database
    if (!(await store(key, version, clean))) return stale();
    return NextResponse.json(await load());
  } catch (error) {
    return handleError(error, "Home sections save");
  }
}

// PATCH { action: "rename", name, to } or { action: "delete", name, moveTo }: categories only, because products must follow.
export async function PATCH(req) {
  try {
    const denied = await requireAdmin();
    if (denied) return denied;
    const body = await req.json();
    const { version, items } = await getCategories();
    if (body.version !== version) return stale();
    const from = items.find((c) => c.name === body.name);
    if (!from) return stale();
    const others = items.filter((c) => c !== from);

    let target = "";
    let next;
    if (body.action === "rename") {
      target = text(body.to, 60);
      if (!target) return fail("Write a name.");
      if (others.some((c) => same(c.name, target))) return fail("This category already exists. To join them, delete this one and move its products.");
      next = items.map((c) => (c === from ? { ...c, name: target } : c));
    } else if (body.action === "delete") {
      if (from.total) {
        target = others.find((c) => c.name === body.moveTo)?.name || "";
        if (!target) return fail(`Choose where to move the ${from.total} products first.`);
      }
      next = others;
    } else return fail("Invalid request.");

    if (!(await store("categories", version, next.map(({ name, image, active }) => ({ name, image, active }))))) return stale();
    if (target) {
      await Product.updateMany({ category: from.name }, { $set: { category: target } });
      await renameInDesignForm(from.name, target);
    }
    return NextResponse.json(await load());
  } catch (error) {
    return handleError(error, "Category change");
  }
}
