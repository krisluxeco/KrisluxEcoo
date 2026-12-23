import { NextResponse } from "next/server";
import connectDb from "@/lib/db";
import HomeLayer from "@/models/homeLayer.model";
import "@/models/product.model";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await connectDb();
    const layers = await HomeLayer.find({ active: true })
      .sort({ order: 1, createdAt: 1 })
      .populate({
        path: "productIds",
        match: { status: { $ne: "draft" } },
      })
      .lean();

    const formatted = layers
      .map((l) => ({
        _id: String(l._id),
        pretitle: l.pretitle || "",
        title: l.title,
        subtitle: l.subtitle || "",
        order: l.order ?? 0,
        products: (l.productIds || []).filter(Boolean),
      }))
      .filter((l) => l.products.length > 0);

    return NextResponse.json({ layers: formatted });
  } catch (error) {
    console.error("Error fetching public home layers:", error);
    return NextResponse.json({ layers: [] }, { status: 500 });
  }
}
