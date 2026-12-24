import { auth } from "@/auth";
import connectDb from "@/lib/db";
import User from "@/models/user.model";
import { NextResponse } from "next/server";
import mongoose from "mongoose";
import Quote from "@/models/quote.model";
import PartnerApplication from "@/models/partnerApplication.model";
import { requireAdmin } from "@/lib/adminAuth";
import { fail, handleError } from "@/lib/apiError";
import { removePrivateFiles } from "@/lib/mediaStore";

export async function PUT(req, { params }) {
  try {
    await connectDb();
    const session = await auth();

    if (session?.user?.role !== "admin") {
      return NextResponse.json({ message: "You are Not Admin" }, { status: 400 });
    }

    const { id } = await params;
    // Only blocking is managed here. Roles and approval go through KYC Approvals.
    const { isBlocked } = await req.json();
    if (typeof isBlocked !== "boolean") {
      return NextResponse.json({ message: "Nothing to update" }, { status: 400 });
    }

    // Prevent blocking yourself
    if (session.user.id === id) {
        return NextResponse.json({ message: "Cannot block your own account" }, { status: 400 });
    }

    const updatedUser = await User.findByIdAndUpdate(id, { $set: { isBlocked } }, { returnDocument: "after" }).select("firstName lastName email role isBlocked");
    
    if (!updatedUser) {
      return NextResponse.json({ message: "User not found" }, { status: 404 });
    }

    return NextResponse.json({ message: "User updated successfully", user: updatedUser }, { status: 200 });
  } catch (error) {
    return NextResponse.json({ message: `Error: ${error.message}` }, { status: 500 });
  }
}

// Accounts with orders are kept: the order history must always show who was involved.
export async function DELETE(req, { params }) {
  try {
    const denied = await requireAdmin();
    if (denied) return denied;
    const session = await auth();
    const { id } = await params;
    if (!mongoose.isValidObjectId(id)) return fail("Account not found.", 404);
    if (session.user.id === id) return fail("You cannot delete your own account.");
    await connectDb();
    const user = await User.findById(id).select("role kycDocs.files").lean();
    if (!user) return fail("Account not found.", 404);
    if (user.role === "admin") return fail("Admin accounts cannot be deleted here.", 403);
    if (await Quote.exists({ $or: [{ userId: id }, { assignedManufacturer: id }, { logisticsOrgId: id }] })) {
      return fail("This account has orders, so it must be kept. Block it instead.", 409);
    }
    await User.deleteOne({ _id: id, role: { $ne: "admin" } });
    // The application goes back one step, so the partner can be invited again or the application deleted.
    await PartnerApplication.updateMany(
      { userId: id },
      { $set: { userId: null, status: "passed" }, $push: { log: { status: "passed", note: "The partner account was deleted", by: session.user.name || session.user.email, at: new Date() } } }
    );
    await removePrivateFiles(user.kycDocs?.files || []);
    return NextResponse.json({ message: "Account deleted" });
  } catch (error) {
    return handleError(error, "Account delete");
  }
}
