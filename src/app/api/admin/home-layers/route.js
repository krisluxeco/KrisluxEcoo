import { NextResponse } from "next/server";
import connectDb from "@/lib/db";
import HomeLayer from "@/models/homeLayer.model";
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
    const [layers, products] = await Promise.all([
      HomeLayer.find({}).sort({ order: 1, createdAt: 1 }).lean(),
      Product.find({ status: { $ne: "draft" } })
        .select("name category price discountPrice images stock")
        .sort({ createdAt: -1 })
        .lean(),
    ]);

    return NextResponse.json({ layers, products });
  } catch (error) {
    console.error("Error fetching admin home layers:", error);
    return NextResponse.json({ error: "Failed to load home layers" }, { status: 500 });
  }
}

export async function POST(req) {
  try {
    const session = await auth();
    if (!session || session.user.role !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    if (!body.title || typeof body.title !== "string" || !body.title.trim()) {
      return NextResponse.json({ error: "Layer title is required" }, { status: 400 });
    }

    await connectDb();
    const count = await HomeLayer.countDocuments({});
    const layer = await HomeLayer.create({
      pretitle: (body.pretitle || "Contract Procurement").trim(),
      title: body.title.trim(),
      subtitle: (body.subtitle || "").trim(),
      order: Number.isFinite(Number(body.order)) ? Number(body.order) : count,
      active: body.active !== false,
      productIds: Array.isArray(body.productIds) ? body.productIds : [],
    });

    return NextResponse.json({ layer, message: "Layer created" }, { status: 201 });
  } catch (error) {
    console.error("Error creating home layer:", error);
    return NextResponse.json({ error: "Failed to create layer" }, { status: 500 });
  }
}

export async function PUT(req) {
  try {
    const session = await auth();
    if (!session || session.user.role !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    if (!body._id) {
      return NextResponse.json({ error: "Layer _id is required" }, { status: 400 });
    }

    await connectDb();
    const update = {};
    if (typeof body.pretitle === "string") update.pretitle = body.pretitle.trim();
    if (typeof body.title === "string" && body.title.trim()) update.title = body.title.trim();
    if (typeof body.subtitle === "string") update.subtitle = body.subtitle.trim();
    if (Number.isFinite(Number(body.order))) update.order = Number(body.order);
    if (typeof body.active === "boolean") update.active = body.active;
    if (Array.isArray(body.productIds)) update.productIds = body.productIds;

    const layer = await HomeLayer.findByIdAndUpdate(
      body._id,
      { $set: update },
      { new: true }
    );
    if (!layer) return NextResponse.json({ error: "Layer not found" }, { status: 404 });

    return NextResponse.json({ layer, message: "Layer updated" });
  } catch (error) {
    console.error("Error updating home layer:", error);
    return NextResponse.json({ error: "Failed to update layer" }, { status: 500 });
  }
}

export async function DELETE(req) {
  try {
    const session = await auth();
    if (!session || session.user.role !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const id = new URL(req.url).searchParams.get("id");
    if (!id) return NextResponse.json({ error: "Layer id required" }, { status: 400 });

    await connectDb();
    await HomeLayer.findByIdAndDelete(id);
    return NextResponse.json({ message: "Layer deleted" });
  } catch (error) {
    console.error("Error deleting home layer:", error);
    return NextResponse.json({ error: "Failed to delete layer" }, { status: 500 });
  }
}
