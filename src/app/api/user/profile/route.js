import { NextResponse } from "next/server";
import { auth } from "@/auth";
import connectDb from "@/lib/db";
import User from "@/models/user.model";
import uploadOnCloudinary from "@/lib/cloudinary";
import { VENDOR_ROLES } from "@/lib/roles";
import { fail, handleError } from "@/lib/apiError";

export const dynamic = "force-dynamic";

const MAX_IMAGE_BYTES = 4 * 1024 * 1024;

const publicUser = (u) => ({
  id: u._id.toString(),
  firstName: u.firstName,
  lastName: u.lastName,
  email: u.email,
  mobile: u.mobile || "",
  image: u.image || "",
  role: u.role,
  createdAt: u.createdAt,
  ...(VENDOR_ROLES.includes(u.role) && {
    workshop: {
      artisanCluster: u.workshopDetails?.artisanCluster || "",
      activeWeavers: u.workshopDetails?.activeWeavers || 0,
      specialization: u.workshopDetails?.specialization || "",
    },
  }),
});

export async function GET() {
  try {
    const session = await auth();
    if (!session?.user?.id) return fail("Please sign in to continue.", 401);
    await connectDb();
    const user = await User.findById(session.user.id).lean();
    if (!user) return fail("Account not found.", 404);
    return NextResponse.json({ user: publicUser(user) });
  } catch (error) {
    return handleError(error, "Profile");
  }
}

// Only these fields can be changed here. Company, tax details, role and KYC status go through the KYC review.
export async function PUT(req) {
  try {
    const session = await auth();
    if (!session?.user?.id) return fail("Please sign in to continue.", 401);
    const form = await req.formData();
    const read = (key, max) => String(form.get(key) ?? "").trim().slice(0, max);

    const set = { firstName: read("firstName", 60), lastName: read("lastName", 60), mobile: read("mobile", 20) };
    if (!set.firstName || !set.lastName) return fail("First name and last name are required.");
    if (set.mobile && !/^\+?[\d\s-]{10,17}$/.test(set.mobile)) return fail("Enter a valid mobile number.");

    await connectDb();
    const user = await User.findById(session.user.id).select("role").lean();
    if (!user) return fail("Account not found.", 404);

    if (VENDOR_ROLES.includes(user.role)) {
      if (form.has("artisanCluster")) set["workshopDetails.artisanCluster"] = read("artisanCluster", 120);
      if (form.has("specialization")) set["workshopDetails.specialization"] = read("specialization", 200);
      if (form.has("activeWeavers")) {
        const people = Number(read("activeWeavers", 10) || 0);
        if (!Number.isInteger(people) || people < 0 || people > 100000) return fail("Enter how many people work with you, in numbers.");
        set["workshopDetails.activeWeavers"] = people;
      }
    }

    const image = form.get("image");
    if (image && typeof image !== "string" && image.size > 0) {
      if (!["image/jpeg", "image/png", "image/webp"].includes(image.type)) return fail("Choose a JPG, PNG or WebP photo.");
      if (image.size > MAX_IMAGE_BYTES) return fail("Photo must be smaller than 4 MB.");
      set.image = await uploadOnCloudinary(image);
      if (!set.image) return fail("Photo upload failed. Please try again.", 502);
    }

    const updated = await User.findByIdAndUpdate(user._id, { $set: set }, { returnDocument: "after", runValidators: true }).lean();
    return NextResponse.json({ message: "Saved.", user: publicUser(updated) });
  } catch (error) {
    return handleError(error, "Profile update");
  }
}
