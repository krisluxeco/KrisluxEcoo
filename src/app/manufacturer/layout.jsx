import { requirePortal } from "@/lib/portalGate";
import { VENDOR_ROLES } from "@/lib/roles";

export const metadata = {
  title: "Workshop Portal",
  robots: { index: false, follow: false },
};

export default async function ManufacturerLayout({ children }) {
  await requirePortal(VENDOR_ROLES, "/manufacturer");
  return children;
}
