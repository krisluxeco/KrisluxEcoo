import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { noIndexMetadata } from "@/lib/seo";

export const metadata = noIndexMetadata("Partner KYC");

export default async function KycLayout({ children }) {
  const session = await auth();
  if (!session?.user) redirect("/login?callbackUrl=/onboarding/kyc");
  if (session.user.role === "admin") redirect("/admin/kyc");
  return children;
}
