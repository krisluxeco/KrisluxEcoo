import { redirect } from "next/navigation";
import { auth } from "@/auth";

/**
 * Call this first in every admin page that reads data on the server.
 * The check in the admin layout is not enough: Next.js runs the page at the same time as the layout,
 * so without this the data would still be inside the page sent to a signed-out visitor.
 */
export async function requireAdminPage() {
  const session = await auth();
  if (session?.user?.role !== "admin") redirect("/login");
}
