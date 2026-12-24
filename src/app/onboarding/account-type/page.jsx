import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { noIndexMetadata } from "@/lib/seo";
import { homeForRole } from "@/lib/roles";
import ChooseAccountType from "./ChooseAccountType";

export const metadata = noIndexMetadata("Your account");

export default async function AccountTypePage() {
  const session = await auth();
  if (!session?.user) redirect("/login");
  if (session.user.role !== "user") redirect(homeForRole(session.user.role));
  return <ChooseAccountType email={session.user.email} />;
}
