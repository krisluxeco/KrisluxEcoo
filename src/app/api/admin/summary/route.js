import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/adminAuth";
import { getAdminCounts } from "@/lib/adminCounts";
import { handleError } from "@/lib/apiError";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const denied = await requireAdmin();
    if (denied) return denied;
    return NextResponse.json(await getAdminCounts());
  } catch (error) {
    return handleError(error, "Admin summary");
  }
}
