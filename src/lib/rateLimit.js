/** Light per-instance limit for public forms. Returns a function that is true when this visitor should wait. */
export const rateLimiter = (max, windowMs) => {
  const hits = new Map();
  return (req) => {
    const now = Date.now();
    for (const [k, v] of hits) if (now - v.start > windowMs) hits.delete(k);
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
    const entry = hits.get(ip) || { start: now, count: 0 };
    entry.count += 1;
    hits.set(ip, entry);
    return entry.count > max;
  };
};
