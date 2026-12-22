import { NextResponse } from "next/server";
import connectDb from "@/lib/db";
import CustomDesignConfig from "@/models/customDesignConfig.model";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await connectDb();
    const config = await CustomDesignConfig.getOrCreate();

    const categories = (
      config.categories && config.categories.length > 0
        ? config.categories
        : config.extraCategories || []
    )
      .map((c) => (typeof c === "string" ? c.trim() : ""))
      .filter(Boolean);

    const products = (config.customProducts || []).map((p, idx) => ({
      _id: `${idx}-${p.name}`,
      name: p.name,
      category: p.category || "",
      color: p.color || "",
    }));

    const materialTypes = (config.materialTypes || []).filter((m) => m.active !== false);
    const quantityTiers = (config.quantityTiers || []).filter((q) => q.active !== false);
    const categoryOverrides = (config.categoryOverrides || []).map((ov) => ({
      category: ov.category,
      quantityTiers: (ov.quantityTiers || []).filter((q) => q.active !== false),
      materialTypes: ov.materialTypes || [],
    }));

    return NextResponse.json({
      categories,
      products,
      materialTypes,
      quantityTiers,
      categoryOverrides,
    });
  } catch (error) {
    console.error("Error fetching custom design options:", error);
    return NextResponse.json(
      { error: "Failed to load custom design options" },
      { status: 500 }
    );
  }
}
