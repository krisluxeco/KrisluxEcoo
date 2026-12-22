import { NextResponse } from "next/server";
import connectDb from "@/lib/db";
import SiteSettings from "@/models/siteSettings.model";
import { auth } from "@/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await auth();
    if (!session || session.user.role !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    await connectDb();
    const settings = await SiteSettings.getOrCreate();
    return NextResponse.json({ settings });
  } catch (error) {
    console.error("Error fetching admin site settings:", error);
    return NextResponse.json({ error: "Failed to load settings" }, { status: 500 });
  }
}

export async function PUT(req) {
  try {
    const session = await auth();
    if (!session || session.user.role !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    await connectDb();

    const update = {};
    if (typeof body.showContact === "boolean") update.showContact = body.showContact;
    if (typeof body.showSupport === "boolean") update.showSupport = body.showSupport;
    if (typeof body.contactPhone === "string" && body.contactPhone.trim()) {
      update.contactPhone = body.contactPhone.trim();
    }
    if (typeof body.contactEmail === "string" && body.contactEmail.trim()) {
      update.contactEmail = body.contactEmail.trim();
    }

    const settings = await SiteSettings.findOneAndUpdate(
      { key: "default" },
      { $set: update },
      { new: true, upsert: true }
    );

    return NextResponse.json({ settings, message: "Visibility settings updated" });
  } catch (error) {
    console.error("Error updating admin site settings:", error);
    return NextResponse.json({ error: "Failed to save settings" }, { status: 500 });
  }
}
