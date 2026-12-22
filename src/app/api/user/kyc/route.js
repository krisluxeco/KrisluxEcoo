import { NextResponse } from "next/server";
import connectDb from "@/lib/db";
import User from "@/models/user.model";
import { auth } from "@/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    await connectDb();
    const user = await User.findById(session.user.id)
      .select("firstName lastName email role kycStatus maskedCode kycDocs companyName taxId trustScore")
      .lean();
    if (!user) return NextResponse.json({ error: "User not found" }, { status: 404 });
    return NextResponse.json({ user });
  } catch (error) {
    console.error("Error fetching KYC status:", error);
    return NextResponse.json({ error: "Failed to load KYC status" }, { status: 500 });
  }
}

export async function POST(req) {
  try {
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = await req.json();
    const role = ["manufacturer", "exporter", "trader", "3pl", "buyer"].includes(body.role)
      ? body.role
      : undefined;

    await connectDb();

    const update = {
      ...(role ? { role } : {}),
      companyName: typeof body.companyName === "string" ? body.companyName.trim() : "",
      taxId: typeof body.gstin === "string" ? body.gstin.trim() : "",
      kycStatus: "PENDING_APPROVAL",
      kycDocs: {
        gstin: typeof body.gstin === "string" ? body.gstin.trim() : "",
        iecCode: typeof body.iecCode === "string" ? body.iecCode.trim() : "",
        pan: typeof body.pan === "string" ? body.pan.trim() : "",
        address: typeof body.address === "string" ? body.address.trim() : "",
        docUrls: Array.isArray(body.docUrls) ? body.docUrls.filter(Boolean) : [],
        submittedAt: new Date(),
        rejectionReason: "",
      },
    };

    const user = await User.findByIdAndUpdate(
      session.user.id,
      { $set: update },
      { new: true }
    ).select("firstName lastName email role kycStatus maskedCode kycDocs");

    return NextResponse.json({
      message: "KYC submitted. Your account is pending KrisluxECO Admin approval.",
      user,
    });
  } catch (error) {
    console.error("Error submitting KYC:", error);
    return NextResponse.json({ error: "Failed to submit KYC" }, { status: 500 });
  }
}
