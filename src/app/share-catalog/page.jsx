import { redirect } from "next/navigation";

// Older links and bookmarks: catalogues are now part of the partner application.
export default function ShareCatalogPage() {
  redirect("/partners#apply");
}
