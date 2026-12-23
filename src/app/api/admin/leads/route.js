import { requireAdmin } from "@/lib/adminAuth";
import { NextResponse } from "next/server";
import connectDb from "@/lib/db";
import Lead from "@/models/Lead.model";
import { escapeRegex } from "@/lib/orderViews";

const STATUSES = Lead.schema.path("status").enumValues;
const SOURCES = Lead.schema.path("source").enumValues;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

export async function GET(req) {
  const denied = await requireAdmin();
  if (denied) return denied;

  try {
    await connectDb();
    const sp = new URL(req.url).searchParams;
    const page = Math.max(1, parseInt(sp.get("page"), 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(sp.get("limit"), 10) || 20));

    const query = {};
    if (SOURCES.includes(sp.get("source"))) query.source = sp.get("source");
    // Days are in India time.
    const from = DAY.test(sp.get("from") || "") ? new Date(`${sp.get("from")}T00:00:00+05:30`) : null;
    const to = DAY.test(sp.get("to") || "") ? new Date(`${sp.get("to")}T23:59:59.999+05:30`) : null;
    if ((from && !isNaN(from)) || (to && !isNaN(to))) query.createdAt = { ...(from && !isNaN(from) && { $gte: from }), ...(to && !isNaN(to) && { $lte: to }) };
    const q = (sp.get("q") || "").trim().slice(0, 100);
    if (q) {
      const rx = { $regex: escapeRegex(q), $options: "i" };
      query.$or = ["buyerName", "companyName", "email", "phone", "subject", "city", "state"].map((k) => ({ [k]: rx }));
    }

    const byStatus = await Lead.aggregate([{ $match: query }, { $group: { _id: "$status", n: { $sum: 1 } } }]);
    const counts = Object.fromEntries(STATUSES.map((s) => [s, byStatus.find((r) => r._id === s)?.n || 0]));
    if (STATUSES.includes(sp.get("status"))) query.status = sp.get("status");
    const [data, total] = await Promise.all([
      Lead.find(query).sort({ createdAt: sp.get("sort") === "oldest" ? 1 : -1 }).skip((page - 1) * limit).limit(limit).lean(),
      Lead.countDocuments(query),
    ]);
    return NextResponse.json({ success: true, data, counts, pagination: { total, page, limit, pages: Math.ceil(total / limit) } });
  } catch (error) {
    console.error("Error fetching leads:", error);
    return NextResponse.json({ success: false, error: "Could not load the leads" }, { status: 500 });
  }
}
