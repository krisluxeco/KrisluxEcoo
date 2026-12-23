import { redirect } from "next/navigation";
import { requireApprovedSupplyChainUser } from "@/lib/kycGuard";

/** Server-side page gate: sign in, then KYC, then the right role. */
export async function requirePortal(roles, path) {
  const { user, error, status, code } = await requireApprovedSupplyChainUser(roles);
  if (!error) return user;
  if (status === 401) redirect(`/login?callbackUrl=${encodeURIComponent(path)}`);
  if (code === "KYC_REQUIRED") redirect("/onboarding/kyc");
  redirect("/login?error=AccessDenied");
}
