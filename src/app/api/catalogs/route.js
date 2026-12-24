import { requireAdmin } from "@/lib/adminAuth";
import connectDb from "@/lib/db";
import { Catalog } from "@/models/catalog.model";
import { NextResponse } from "next/server";

export async function GET(req) {
  const denied = await requireAdmin();
  if (denied) return denied;

  try {
    await connectDb();

    const catalogs = await Catalog.find({}).sort({ createdAt: -1 }).lean();

    return NextResponse.json({ catalogs }, { status: 200 });
  } catch (error) {
    console.error("Catalogs error:", error);
    return NextResponse.json({ message: "Failed to load catalogs" }, { status: 500 });
  }
}
