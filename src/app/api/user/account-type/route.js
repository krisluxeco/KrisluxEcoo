import { NextResponse } from "next/server";
import connectDb from "@/lib/db";
import User from "@/models/user.model";
import { auth } from "@/auth";
import { fail, handleError } from "@/lib/apiError";

// POST { type: "buyer" | "supplier" }: what a new Google account is. It never changes the role or gives any access.
export async function POST(req) {
  try {
    const session = await auth();
    if (!session?.user?.id) return fail("Please sign in to continue.", 401);
    const { type } = await req.json();
    if (!["buyer", "supplier"].includes(type)) return fail("Choose what describes you.");
    await connectDb();
    // A supplier applies on the partner page first, so the account is not asked for buyer documents.
    await User.updateOne({ _id: session.user.id, role: "user" }, { $set: { accountType: type === "buyer" ? "buyer" : "customer" } });
    return NextResponse.json({ success: true });
  } catch (error) {
    return handleError(error, "Account type");
  }
}
