import { requirePortal } from "@/lib/portalGate";

export const metadata = {
  title: "Logistics Portal",
  robots: { index: false, follow: false },
};
// Lets the bottom bar sit above the home line of newer phones.
export const viewport = { viewportFit: "cover" };

export default async function LogisticsLayout({ children }) {
  await requirePortal(["3pl"], "/logistics");
  return children;
}
