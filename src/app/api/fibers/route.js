import { NextResponse } from "next/server";
import { publicFibers } from "@/lib/homeSections";
import { handleError } from "@/lib/apiError";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return NextResponse.json({ fibers: await publicFibers() });
  } catch (error) {
    return handleError(error, "Fibers");
  }
}
