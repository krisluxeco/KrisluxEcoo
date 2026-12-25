import { NextResponse } from "next/server";
import connectDb from "@/lib/db";
import Vacancy from "@/models/vacancy.model";
import { requireAdmin } from "@/lib/adminAuth";
import { readVacancy } from "@/lib/careers";
import { fail, handleError } from "@/lib/apiError";

export async function GET() {
  try {
    const denied = await requireAdmin();
    if (denied) return denied;
    await connectDb();
    return NextResponse.json(await Vacancy.find().sort({ createdAt: -1 }).lean());
  } catch (error) {
    return handleError(error, "Vacancies");
  }
}

export async function POST(req) {
  try {
    const denied = await requireAdmin();
    if (denied) return denied;
    const { data, error } = readVacancy(await req.json());
    if (error) return fail(error);
    await connectDb();
    return NextResponse.json(await Vacancy.create(data), { status: 201 });
  } catch (error) {
    return handleError(error, "Add vacancy");
  }
}
