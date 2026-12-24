import { redirect } from "next/navigation";
import connectDb from "@/lib/db";
import User from "@/models/user.model";
import { auth } from "@/auth";
import { homeForRole } from "@/lib/roles";

/** Google sign-in lands here. New Google accounts say what they are once, unless they chose it on the signup page. */
export default async function PostLogin({ searchParams }) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  const { type } = await searchParams;
  await connectDb();
  const user = await User.findById(session.user.id).select("role accountType").lean();
  if (user?.role === "user" && user.accountType === "ask") {
    if (type !== "buyer") redirect("/onboarding/account-type");
    await User.updateOne({ _id: user._id, accountType: "ask" }, { $set: { accountType: type } });
  }
  redirect(homeForRole(user?.role));
}
