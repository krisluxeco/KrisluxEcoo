import { NextResponse } from "next/server";
import connectDb from "@/lib/db";
import User from "@/models/user.model";
import { auth } from "@/auth";
import { assignMaskedCode } from "@/lib/kycGuard";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const session = await auth();
    if (!session || session.user.role !== "admin") {
      return NextResponse.json({ error: "Admin access required" }, { status: 403 });
    }

    await connectDb();
    const users = await User.find({ role: { $ne: "admin" } })
      .select(
        "firstName lastName email mobile role kycStatus maskedCode kycDocs companyName taxId trustScore approvedAt createdAt"
      )
      .sort({ updatedAt: -1 })
      .lean();

    return NextResponse.json({ users });
  } catch (error) {
    console.error("Error fetching KYC queue:", error);
    return NextResponse.json({ error: "Failed to load KYC queue" }, { status: 500 });
  }
}

export async function PATCH(req) {
  try {
    const session = await auth();
    if (!session || session.user.role !== "admin") {
      return NextResponse.json({ error: "Admin access required" }, { status: 403 });
    }

    const { userId, kycStatus, role, rejectionReason } = await req.json();
    if (!userId || !["PENDING_APPROVAL", "APPROVED", "REJECTED", "SUSPENDED"].includes(kycStatus)) {
      return NextResponse.json({ error: "Valid userId and kycStatus required" }, { status: 400 });
    }

    await connectDb();
    const target = await User.findById(userId);
    if (!target) return NextResponse.json({ error: "User not found" }, { status: 404 });

    if (role && ["user", "manufacturer", "exporter", "trader", "3pl", "buyer"].includes(role)) {
      target.role = role;
    }

    target.kycStatus = kycStatus;
    if (kycStatus === "APPROVED") {
      if (!target.maskedCode) {
        target.maskedCode = await assignMaskedCode(target.role);
      }
      target.approvedBy = session.user.id;
      target.approvedAt = new Date();
      target.isBlocked = false;
      if (target.kycDocs) target.kycDocs.rejectionReason = "";
    } else if (kycStatus === "SUSPENDED") {
      target.isBlocked = true;
    } else if (kycStatus === "REJECTED" && rejectionReason) {
      target.kycDocs = { ...(target.kycDocs || {}), rejectionReason };
    }

    await target.save();

    return NextResponse.json({
      message: `Account ${kycStatus.toLowerCase()}`,
      user: target,
    });
  } catch (error) {
    console.error("Error updating KYC status:", error);
    return NextResponse.json({ error: "Failed to update KYC" }, { status: 500 });
  }
}
