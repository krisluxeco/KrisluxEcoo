import { auth } from "@/auth";
import connectDb from "@/lib/db";
import User from "@/models/user.model";
import { NextResponse } from "next/server";
import { ROLE_LABELS } from "@/lib/roles";
import { escapeRegex } from "@/lib/orderViews";

export async function GET(req) {
  try {
    await connectDb();
    const session = await auth();

    if (session?.user?.role !== "admin") {
      return NextResponse.json({ message: "You are Not Admin" }, { status: 400 });
    }

    const { searchParams } = new URL(req.url);
    const page = Math.max(1, parseInt(searchParams.get("page"), 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(searchParams.get("limit"), 10) || 20));
    const search = escapeRegex((searchParams.get("search") || "").trim().slice(0, 100));

    const query = {};
    const role = searchParams.get("role");
    if (Object.hasOwn(ROLE_LABELS, role || "")) query.role = role;
    const access = searchParams.get("access");
    if (access === "blocked") query.isBlocked = true;
    if (access === "active") query.isBlocked = { $ne: true };
    if (searchParams.get("orders") === "yes") query.quotesRequested = { $gt: 0 };
    if (searchParams.get("orders") === "no") query.quotesRequested = { $not: { $gt: 0 } };
    const sort = { login: { lastLogin: -1, createdAt: -1 }, newest: { createdAt: -1 }, name: { firstName: 1, lastName: 1 }, orders: { quotesRequested: -1, createdAt: -1 } }[searchParams.get("sort")] || { createdAt: -1 };
    if (search) {
      query.$or = [
        { email: { $regex: search, $options: "i" } },
        { companyName: { $regex: search, $options: "i" } },
        { firstName: { $regex: search, $options: "i" } },
        { lastName: { $regex: search, $options: "i" } },
        { mobile: { $regex: search, $options: "i" } },
        { maskedCode: { $regex: search, $options: "i" } },
      ];
    }

    const skip = (page - 1) * limit;

    const [users, total] = await Promise.all([
      User.find(query).select("-password -resetOtp -resetOtpExpires -inviteTokenHash -kycDocs.files -kycDocs.bank").sort(sort).skip(skip).limit(limit).lean(),
      User.countDocuments(query),
    ]);

    // Format metrics
    const stats = {
      totalUsers: await User.countDocuments(),
      totalTimeSpent: await User.aggregate([{ $group: { _id: null, total: { $sum: "$totalTimeSpent" } } }]),
      totalQuotes: await User.aggregate([{ $group: { _id: null, total: { $sum: "$quotesRequested" } } }])
    };

    return NextResponse.json({
      users,
      stats: {
        totalUsers: stats.totalUsers,
        totalTimeSpentHours: (stats.totalTimeSpent[0]?.total || 0) / 3600,
        totalQuotes: stats.totalQuotes[0]?.total || 0
      },
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    }, { status: 200 });
  } catch (error) {
    return NextResponse.json({ message: `Error: ${error.message}` }, { status: 500 });
  }
}
