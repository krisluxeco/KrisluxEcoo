// Progress photos: rules shared by the workshop's screen and the API.

export const MAX_PHOTOS_PER_PRODUCT = 4;

/** All photos of one history entry. Older entries hold a single photoUrl. */
export const entryPhotos = (entry) =>
  entry?.photos?.length ? entry.photos : entry?.photoUrl ? [{ item: 0, name: "", url: entry.photoUrl }] : [];

/**
 * Checks the photos sent for a step. `allowed(photo)` says whether the photo may be used on this order.
 * Returns { error } or { photos } ready to save.
 */
export const checkPhotos = (list, items, allowed) => {
  if (!Array.isArray(list) || !list.length) return { error: "Add at least one photo of the work." };
  const photos = [];
  const count = {};
  for (const p of list) {
    const item = p?.item;
    if (!Number.isInteger(item) || !items[item] || typeof p.url !== "string") return { error: "Invalid photo. Please refresh and try again." };
    if (photos.some((x) => x.url === p.url)) continue;
    if (!allowed(p)) return { error: "This photo was not uploaded for this order. Please add it again." };
    count[item] = (count[item] || 0) + 1;
    if (count[item] > MAX_PHOTOS_PER_PRODUCT) return { error: `You can add up to ${MAX_PHOTOS_PER_PRODUCT} photos for each product.` };
    photos.push({ item, name: items[item].productName, url: p.url });
  }
  return { photos: photos.sort((a, b) => a.item - b.item) };
};
