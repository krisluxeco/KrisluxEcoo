import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import connectDb from "@/lib/db";
import SiteSettings from "@/models/siteSettings.model";
import { auth } from "@/auth";
import { isValidGstin } from "@/lib/kycValidation";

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
    if (typeof body.showCareers === "boolean") update.showCareers = body.showCareers;
    if (body.careers && typeof body.careers === "object") {
      if (typeof body.careers.email === "string") update["careers.email"] = body.careers.email.trim().slice(0, 120);
      const email = update["careers.email"];
      if (email && !/^[^\s@?&]+@[^\s@?&]+\.[^\s@?&]+$/.test(email)) return NextResponse.json({ error: "Enter a valid email for applications." }, { status: 400 });
    }
    if (typeof body.contactPhone === "string" && body.contactPhone.trim()) {
      update.contactPhone = body.contactPhone.trim();
    }
    if (typeof body.contactEmail === "string" && body.contactEmail.trim()) {
      update.contactEmail = body.contactEmail.trim();
    }

    if (typeof body.claimsEmail === "string") {
      update.claimsEmail = body.claimsEmail.trim().slice(0, 120);
      if (update.claimsEmail && !/^[^\s@?&]+@[^\s@?&]+\.[^\s@?&]+$/.test(update.claimsEmail)) return NextResponse.json({ error: "Enter a valid email for claims." }, { status: 400 });
    }
    if (body.artisans !== undefined) {
      const artisans = Number(body.artisans);
      if (!Number.isInteger(artisans) || artisans < 1 || artisans > 1000000) return NextResponse.json({ error: "Enter the number of artisans, for example 210." }, { status: 400 });
      update.artisans = artisans;
    }

    if (body.company && typeof body.company === "object") {
      const max = { legalName: 150, address: 300, hubAddress: 300, gstin: 15, hsn: 8, lut: 40, accountName: 150, bankName: 100, accountNumber: 34, ifsc: 11, upi: 80 };
      for (const [key, length] of Object.entries(max)) {
        if (typeof body.company[key] === "string") update[`company.${key}`] = body.company[key].trim().slice(0, length);
      }
      const { "company.gstin": gstin, "company.hsn": hsn, "company.ifsc": ifsc } = update;
      const bad = gstin && !isValidGstin(gstin) ? "This GSTIN is not valid. Check all 15 characters."
        : hsn && !/^\d{4,8}$/.test(hsn) ? "HSN code has 4 to 8 digits."
        : ifsc && !/^[A-Z]{4}0[A-Z0-9]{6}$/i.test(ifsc) ? "IFSC looks like SBIN0001234." : "";
      if (bad) return NextResponse.json({ error: bad }, { status: 400 });
    }

    const settings = await SiteSettings.findOneAndUpdate(
      { key: "default" },
      { $set: update },
      { returnDocument: "after", upsert: true }
    );

    if (update.artisans || update.contactEmail || "claimsEmail" in update) revalidatePath("/", "layout"); // pages show the new value at once

    return NextResponse.json({ settings, message: "Visibility settings updated" });
  } catch (error) {
    console.error("Error updating admin site settings:", error);
    return NextResponse.json({ error: "Failed to save settings" }, { status: 500 });
  }
}
