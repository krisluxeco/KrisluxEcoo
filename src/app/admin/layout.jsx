import { Suspense } from "react";
import { auth } from "@/auth";
import AdminShell from "@/components/admin/AdminShell";
import { redirect } from "next/navigation";

export default async function AdminLayout({ children }) {
  const session = await auth();

  if (session?.user?.role !== "admin") {
    redirect("/login");
  }

  // Pages keep their filters in the address, which needs a Suspense boundary.
  return <AdminShell><Suspense>{children}</Suspense></AdminShell>;
}