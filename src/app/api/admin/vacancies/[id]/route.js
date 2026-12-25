import { NextResponse } from "next/server";
import mongoose from "mongoose";
import connectDb from "@/lib/db";
import Vacancy from "@/models/vacancy.model";
import { requireAdmin } from "@/lib/adminAuth";
import { readVacancy } from "@/lib/careers";
import { removePrivateFiles } from "@/lib/mediaStore";
import { fail, handleError } from "@/lib/apiError";

// PUT the whole vacancy to save it.
export async function PUT(req, { params }) {
  try {
    const denied = await requireAdmin();
    if (denied) return denied;
    const { id } = await params;
    if (!mongoose.isValidObjectId(id)) return fail("Invalid vacancy.");
    const { data, error } = readVacancy(await req.json());
    if (error) return fail(error);
    await connectDb();
    const { file, ...rest } = data;
    const old = await Vacancy.findByIdAndUpdate(id, file ? { $set: data } : { $set: rest, $unset: { file: 1 } }, { returnDocument: "before" });
    if (!old) return fail("Vacancy not found.", 404);
    if (old.file?.publicId && old.file.publicId !== file?.publicId) await removePrivateFiles([old.file]);
    return NextResponse.json({ success: true });
  } catch (error) {
    return handleError(error, "Save vacancy");
  }
}

// PATCH { isActive }: opens or closes a vacancy.
export async function PATCH(req, { params }) {
  try {
    const denied = await requireAdmin();
    if (denied) return denied;
    const { id } = await params;
    const { isActive } = await req.json();
    if (!mongoose.isValidObjectId(id) || typeof isActive !== "boolean") return fail("Invalid request.");
    await connectDb();
    const saved = await Vacancy.findByIdAndUpdate(id, { $set: { isActive } });
    return saved ? NextResponse.json({ success: true }) : fail("Vacancy not found.", 404);
  } catch (error) {
    return handleError(error, "Vacancy status");
  }
}

export async function DELETE(req, { params }) {
  try {
    const denied = await requireAdmin();
    if (denied) return denied;
    const { id } = await params;
    if (!mongoose.isValidObjectId(id)) return fail("Invalid vacancy.");
    await connectDb();
    const old = await Vacancy.findByIdAndDelete(id);
    if (!old) return fail("Vacancy not found.", 404);
    if (old.file?.publicId) await removePrivateFiles([old.file]);
    return NextResponse.json({ success: true });
  } catch (error) {
    return handleError(error, "Delete vacancy");
  }
}
