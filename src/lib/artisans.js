import connectDb from "@/lib/db";
import SiteSettings from "@/models/siteSettings.model";
import { FACTS } from "@/content/facts";

/** The artisan count set by the admin. Pages still open with the built-in number if the database is down. */
export async function getArtisans() {
  try {
    await connectDb();
    const saved = await SiteSettings.findOne({ key: "default" }).select("artisans").lean();
    return saved?.artisans || FACTS.artisans;
  } catch (err) {
    console.error("Artisan count:", err);
    return FACTS.artisans;
  }
}
