import { NextResponse } from "next/server";
import connectDb from "@/lib/db";
import SiteSettings from "@/models/siteSettings.model";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await connectDb();
    const settings = await SiteSettings.getOrCreate();
    return NextResponse.json({
      showContact: settings.showContact !== false,
      showSupport: settings.showSupport !== false,
      contactPhone: settings.contactPhone || "+91 8893460358",
      contactEmail: settings.contactEmail || "infokrisluxeco@gmail.com",
    });
  } catch (error) {
    console.error("Error fetching site settings:", error);
    return NextResponse.json({
      showContact: true,
      showSupport: true,
      contactPhone: "+91 8893460358",
      contactEmail: "infokrisluxeco@gmail.com",
    });
  }
}
