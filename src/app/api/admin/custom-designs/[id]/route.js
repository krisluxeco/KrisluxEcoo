import { NextResponse } from "next/server";
import connectDb from "@/lib/db";
import CustomDesign from "@/models/customDesign.model";
import Quote from "@/models/quote.model";
import mongoose from "mongoose";
import { auth } from "@/auth";
import { requireAdmin } from "@/lib/adminAuth";
import { fail, handleError } from "@/lib/apiError";

export async function PUT(req, { params }) {
  try {
    const session = await auth();
    if (!session || session.user.role !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await params;
    const { status } = await req.json();

    if (!status) {
      return NextResponse.json({ error: "Status is required" }, { status: 400 });
    }

    await connectDb();
    const updatedRequest = await CustomDesign.findByIdAndUpdate(
      id,
      { status },
      { new: true }
    );

    if (!updatedRequest) {
      return NextResponse.json({ error: "Request not found" }, { status: 404 });
    }

    return NextResponse.json(
      { message: "Status updated successfully", request: updatedRequest },
      { status: 200 }
    );
  } catch (error) {
    console.error("Error updating custom design status:", error);
    return NextResponse.json(
      { error: "Failed to update status." },
      { status: 500 }
    );
  }
}

export async function DELETE(req, { params }) {
  try {
    const denied = await requireAdmin();
    if (denied) return denied;
    const { id } = await params;
    if (!mongoose.isValidObjectId(id)) return fail("Request not found.", 404);
    await connectDb();
    if (await Quote.exists({ customDesignId: id })) return fail("This request was moved to orders. Delete that order first.", 409);
    const gone = await CustomDesign.findByIdAndDelete(id);
    if (!gone) return fail("Request not found.", 404);
    return NextResponse.json({ message: "Request deleted" });
  } catch (error) {
    return handleError(error, "Custom design delete");
  }
}
