import { NextResponse } from "next/server";
import { getCategories } from "@/lib/homeSections";

export const dynamic = "force-dynamic";

/** Category names for the menu, in the order set in Admin > Home Sections. */
export async function GET() {
  try {
    const { items } = await getCategories();
    return NextResponse.json(items.filter((c) => c.live > 0).map((c) => c.name));
  } catch (error) {
    console.error("Error fetching categories:", error);
    return NextResponse.json({ error: "Failed to fetch categories" }, { status: 500 });
  }
}
