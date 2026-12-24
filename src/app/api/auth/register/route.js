import connectDb from "@/lib/db.js";
import User from "@/models/user.model.js";
import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";

const str = (v, max) => (typeof v === "string" ? v.trim().slice(0, max) : "");

export async function POST(req) {
  try {
    const body = await req.json();
    const firstName = str(body.firstName, 60);
    const lastName = str(body.lastName, 60);
    const email = str(body.email, 120).toLowerCase();
    const password = typeof body.password === "string" ? body.password : "";

    // Suppliers and logistics partners cannot sign up here: they get a private invite.
    // KrisluxECO sells to businesses only, so every new account is a business buyer.
    const accountType = body.accountType;

    if (accountType !== "buyer") {
      return NextResponse.json({ message: "Choose what describes you." }, { status: 400 });
    }
    if (!firstName || !lastName || !email || !password) {
      return NextResponse.json({ message: "All fields are required" }, { status: 400 });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ message: "Please enter a valid email address" }, { status: 400 });
    }
    if (password.length < 6 || password.length > 72) {
      return NextResponse.json({ message: "Password must be 6 to 72 characters!" }, { status: 400 });
    }

    await connectDb();
    if (await User.exists({ email })) {
      return NextResponse.json({ message: "Email already exists!" }, { status: 400 });
    }

    const user = await User.create({ firstName, lastName, email, password: await bcrypt.hash(password, 10), role: "user", accountType });
    // Never return the document itself: it contains the password hash.
    return NextResponse.json({ success: true, user: { id: user._id, firstName, lastName, email, role: "user" } }, { status: 201 });
  } catch (error) {
    if (error.code === 11000) return NextResponse.json({ message: "Email already exists!" }, { status: 400 });
    console.error("Register error:", error);
    return NextResponse.json({ message: "Could not create your account. Please try again." }, { status: 500 });
  }
}
