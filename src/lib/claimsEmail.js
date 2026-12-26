import connectDb from "@/lib/db";
import SiteSettings from "@/models/siteSettings.model";
import { BUSINESS } from "@/lib/seo";

/** Where buyers send damage and return claims. Set in Admin > Profile & Company; empty means the store email. */
export async function getClaimsEmail() {
  try {
    await connectDb();
    const settings = await SiteSettings.getOrCreate();
    return settings.claimsEmail || settings.contactEmail || BUSINESS.email;
  } catch (err) {
    console.error("Claims email:", err);
    return BUSINESS.email;
  }
}
