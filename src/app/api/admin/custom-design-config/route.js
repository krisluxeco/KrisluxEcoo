import { NextResponse } from "next/server";
import connectDb from "@/lib/db";
import CustomDesignConfig from "@/models/customDesignConfig.model";
import Product from "@/models/product.model";
import { auth } from "@/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await auth();
    if (!session || session.user.role !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    await connectDb();
    const [config, storeCategories, storeProducts] = await Promise.all([
      CustomDesignConfig.getOrCreate(),
      Product.distinct("category", { status: { $ne: "draft" } }),
      Product.find({ status: { $ne: "draft" } })
        .select("name category specs")
        .sort({ name: 1 })
        .lean(),
    ]);

    const formattedStoreProducts = storeProducts.map((p) => {
      const colorSpec = (p.specs || []).find((s) =>
        /color|colour|shade|finish|tone/i.test(s.key || "")
      );
      return {
        name: p.name,
        category: p.category || "",
        color: colorSpec?.value || "",
      };
    });

    return NextResponse.json({
      config,
      catalogSuggestions: {
        categories: storeCategories.filter(Boolean),
        products: formattedStoreProducts,
      },
    });
  } catch (error) {
    console.error("Error fetching custom design config:", error);
    return NextResponse.json({ error: "Failed to load config" }, { status: 500 });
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

    const categories = Array.isArray(body.categories)
      ? body.categories.map((c) => (typeof c === "string" ? c.trim() : "")).filter(Boolean)
      : undefined;

    const customProducts = Array.isArray(body.customProducts)
      ? body.customProducts
          .filter((p) => p && typeof p.name === "string" && p.name.trim())
          .map((p) => ({
            name: p.name.trim(),
            category: typeof p.category === "string" ? p.category.trim() : "",
            color: typeof p.color === "string" ? p.color.trim() : "",
          }))
      : undefined;

    const materialTypes = Array.isArray(body.materialTypes)
      ? body.materialTypes
          .filter((m) => m && typeof m.name === "string" && m.name.trim())
          .map((m) => ({
            name: m.name.trim(),
            description: typeof m.description === "string" ? m.description.trim() : "",
            active: m.active !== false,
          }))
      : undefined;

    const quantityTiers = Array.isArray(body.quantityTiers)
      ? body.quantityTiers
          .filter((q) => q && typeof q.label === "string" && q.label.trim())
          .map((q) => {
            const minDays = Math.max(1, parseInt(q.minDays, 10) || 7);
            const maxDays = Math.max(minDays, parseInt(q.maxDays, 10) || minDays);
            return {
              label: q.label.trim(),
              minDays,
              maxDays,
              active: q.active !== false,
            };
          })
      : undefined;

    const extraCategories = Array.isArray(body.extraCategories)
      ? body.extraCategories.map((c) => (typeof c === "string" ? c.trim() : "")).filter(Boolean)
      : undefined;

    const categoryOverrides = Array.isArray(body.categoryOverrides)
      ? body.categoryOverrides
          .filter((ov) => ov && typeof ov.category === "string" && ov.category.trim())
          .map((ov) => ({
            category: ov.category.trim(),
            quantityTiers: Array.isArray(ov.quantityTiers)
              ? ov.quantityTiers
                  .filter((q) => q && typeof q.label === "string" && q.label.trim())
                  .map((q) => {
                    const minDays = Math.max(1, parseInt(q.minDays, 10) || 7);
                    const maxDays = Math.max(minDays, parseInt(q.maxDays, 10) || minDays);
                    return {
                      label: q.label.trim(),
                      minDays,
                      maxDays,
                      active: q.active !== false,
                    };
                  })
              : [],
            materialTypes: Array.isArray(ov.materialTypes)
              ? ov.materialTypes.map((m) => String(m).trim()).filter(Boolean)
              : [],
          }))
      : undefined;

    const update = {};
    if (categories !== undefined) update.categories = categories;
    if (customProducts !== undefined) update.customProducts = customProducts;
    if (materialTypes !== undefined) update.materialTypes = materialTypes;
    if (quantityTiers !== undefined) update.quantityTiers = quantityTiers;
    if (extraCategories !== undefined) update.extraCategories = extraCategories;
    if (categoryOverrides !== undefined) update.categoryOverrides = categoryOverrides;

    const config = await CustomDesignConfig.findOneAndUpdate(
      { key: "default" },
      { $set: update },
      { new: true, upsert: true }
    );

    return NextResponse.json({ config, message: "Configuration saved" });
  } catch (error) {
    console.error("Error updating custom design config:", error);
    return NextResponse.json({ error: "Failed to save config" }, { status: 500 });
  }
}
