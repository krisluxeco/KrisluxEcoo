import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import connectDb from "@/lib/db";
import User from "@/models/user.model";
import PartnerApplication from "@/models/partnerApplication.model";
import { INVITED_ROLES, homeForRole } from "@/lib/roles";
import { hashToken } from "@/lib/manufacturerAuth";

const findInvitedUser = async (token) => {
  if (!token || typeof token !== "string" || !/^[a-f0-9]{64}$/.test(token)) return null;
  await connectDb();
  return User.findOne({
    inviteTokenHash: hashToken(token),
    inviteTokenExpires: { $gt: new Date() },
    $or: [{ role: { $in: INVITED_ROLES } }, { role: "user", inviteRole: { $in: INVITED_ROLES } }],
    isBlocked: { $ne: true },
  });
};

const INVALID = "This invite link is invalid or has expired. Please ask the KrisluxECO team to resend it.";

// GET: check the link and show who it belongs to
export async function GET(req, { params }) {
  try {
    const { token } = await params;
    const user = await findInvitedUser(token);
    if (!user) return NextResponse.json({ message: INVALID }, { status: 404 });

    return NextResponse.json(
      {
        success: true,
        firstName: user.firstName,
        email: user.email,
        workshopName: user.companyName || user.workshopDetails?.workshopName || "",
        // An existing customer accepting a partner invite is activating it, not only resetting a password.
        isReset: !!user.password && !user.inviteRole,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("Invite lookup error:", error);
    return NextResponse.json({ message: "Something went wrong" }, { status: 500 });
  }
}

// POST: set the password and consume the token
export async function POST(req, { params }) {
  try {
    const { token } = await params;
    const { password } = await req.json();

    if (typeof password !== "string" || password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
      return NextResponse.json(
        { message: "Password must be at least 8 characters and contain letters and numbers." },
        { status: 400 }
      );
    }
    if (password.length > 128) {
      return NextResponse.json({ message: "Password is too long." }, { status: 400 });
    }

    const user = await findInvitedUser(token);
    if (!user) return NextResponse.json({ message: INVALID }, { status: 404 });

    // An existing customer who accepts gets the details from their application, so KYC starts filled in.
    const app = user.inviteRole ? await PartnerApplication.findOne({ userId: user._id, status: "invited" }).lean() : null;
    const details = app
      ? {
          companyName: app.organisationName,
          mobile: app.mobile,
          "workshopDetails.workshopName": app.organisationName,
          "workshopDetails.artisanCluster": `${app.district}, ${app.state}`,
          "workshopDetails.specialization": app.fibres.join(", "),
        }
      : {};

    // Consume atomically so the same link can't be used twice in parallel
    const consumed = await User.findOneAndUpdate(
      { _id: user._id, inviteTokenHash: user.inviteTokenHash },
      {
        $set: {
          password: await bcrypt.hash(password, 10),
          isVerified: true,
          inviteTokenHash: null,
          inviteTokenExpires: null,
          inviteRole: "",
          ...details,
          ...(user.inviteRole && { role: user.inviteRole }),
        },
      },
      { returnDocument: "after" }
    );
    if (!consumed) return NextResponse.json({ message: INVALID }, { status: 404 });

    return NextResponse.json({ success: true, email: consumed.email, home: homeForRole(consumed.role) }, { status: 200 });
  } catch (error) {
    console.error("Invite accept error:", error);
    return NextResponse.json({ message: "Failed to set password" }, { status: 500 });
  }
}
