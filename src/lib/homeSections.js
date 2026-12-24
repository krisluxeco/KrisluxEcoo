import connectDb from "@/lib/db";
import HomeSection from "@/models/homeSection.model";
import Product from "@/models/product.model";
import { NATURAL_FIBERS } from "@/content/naturalFibers";

const read = async (key) => {
  await connectDb();
  return HomeSection.findOne({ key }).lean();
};

/** { version, items } with hidden ones included. Version 0 = never changed by an admin. */
export async function getFibers() {
  const saved = await read("fibers");
  const items = saved ? saved.items : NATURAL_FIBERS.map(({ num, ...f }) => ({ ...f, active: true }));
  return { version: saved?.version || 0, items };
}

export const publicFibers = async () => (await getFibers()).items.filter((f) => f.active);

/**
 * Categories live on the products. The saved list adds order, picture, hiding, and new names without products yet.
 * live = products on the website, total = every product including drafts, photo = newest live product's picture.
 */
export async function getCategories() {
  const saved = await read("categories");
  const live = { $ne: ["$status", "draft"] };
  const groups = await Product.aggregate([
    { $match: { category: { $nin: [null, ""] } } },
    { $sort: { createdAt: -1 } },
    { $group: { _id: "$category", total: { $sum: 1 }, live: { $sum: { $cond: [live, 1, 0] } }, photos: { $push: { $cond: [live, { $arrayElemAt: ["$images.url", 0] }, null] } } } },
    { $sort: { live: -1, _id: 1 } },
  ]);
  const used = new Map(groups.map((g) => [g._id, { live: g.live, total: g.total, photo: g.photos.find(Boolean) || "" }]));
  const listed = saved?.items || [];
  const names = new Set(listed.map((c) => c.name));
  const items = [...listed, ...groups.filter((g) => !names.has(g._id)).map((g) => ({ name: g._id, image: "", active: true }))].map(({ name, image, active }) => ({ name, image, active, live: 0, total: 0, photo: "", ...used.get(name) }));
  return { version: saved?.version || 0, items };
}

/** For the home page: shown, and with something to buy. */
export const publicCategories = async () => (await getCategories()).items.filter((c) => c.active && c.live > 0).map((c) => ({ name: c.name, count: c.live, image: c.image || c.photo }));
