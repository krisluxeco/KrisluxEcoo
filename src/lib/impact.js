import connectDb from "@/lib/db";
import Quote from "@/models/quote.model";

// Starting units added to the ordered quantity. The page tells visitors that a baseline is included.
const BASELINE_UNITS = 500;

/** Estimated impact, used by every page that shows impact numbers so they always match. */
export async function getImpact() {
  await connectDb();
  const quotes = await Quote.find({ status: { $ne: "Rejected" } })
    .select("items.productName items.quantity createdAt")
    .sort({ createdAt: -1 })
    .lean();
  const items = quotes.flatMap((q) => q.items || []);
  const units = BASELINE_UNITS + items.reduce((sum, item) => sum + (item.quantity || 0), 0);

  return {
    methaneKg: units * 1.2,
    co2Kg: units * 0.8,
    biomassTons: (units * 16.4) / 1000,
    plasticTons: (units * 9) / 1000,
    trees: Math.floor(units * 1.3),
    recentItems: items.slice(0, 3).map((item) => ({
      name: item.productName,
      co2: ((item.quantity || 0) * 0.8).toFixed(1),
    })),
  };
}
