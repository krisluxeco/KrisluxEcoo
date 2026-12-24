import connectDb from "@/lib/db";
import { requireAdminPage } from "@/lib/requireAdminPage";
import Product from "@/models/product.model";
import { getCategories } from "@/lib/homeSections";
import ProductsDashboardClient from "@/components/admin/ProductsDashboardClient";

export default async function AdminProductsPage() {
  await requireAdminPage();
  await connectDb();

  // Fetch initial list of products
  const products = await Product.find({}).sort({ createdAt: -1 }).lean();

  const managed = await getCategories();

  // Serialize Mongoose Documents/Objects for Next.js Server-to-Client boundaries
  const serializedProducts = JSON.parse(JSON.stringify(products));

  return (
    <div>
      <ProductsDashboardClient initialProducts={serializedProducts} managedCategories={managed.version ? managed.items.map((c) => c.name) : null} />
    </div>
  );
}
