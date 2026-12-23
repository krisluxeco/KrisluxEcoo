import { requirePortal } from "@/lib/portalGate";

export const metadata = {
  title: "Logistics Portal",
  robots: { index: false, follow: false },
};

export default async function LogisticsLayout({ children }) {
  await requirePortal(["3pl"], "/logistics");
  return children;
}
