import connectDb from "@/lib/db";
import Product from "@/models/product.model";
import User from "@/models/user.model";
import ProductsListClient from "@/components/ProductsListClient";
import { auth } from "@/auth";
import { Suspense } from "react";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Shop Handwoven Natural Fiber Baskets, Planters, Trays & Eco Décor",
  description:
    "Browse handmade baskets, planters, trays, furniture accents, hotel décor and gift hampers across 10 natural fibers — water hyacinth, bamboo, cane, kauna, sitalpati, hemp, sabai, jute, banana fiber & milkweed.",
  path: "/user/products",
  keywords: ["handmade natural fiber baskets India", "buy water hyacinth basket online", "bamboo cane baskets India", "eco home decor India"],
});

export const revalidate = 60;

import ProductsLoading from "./loading";

async function ProductListSection() {
  await connectDb();
  const savedProductIds = [];
  const products = await Product.find({ status: { $ne: "draft" } }).sort({ createdAt: -1 }).lean();
  const serializedProducts = JSON.parse(JSON.stringify(products));

  return (
    <ProductsListClient
      initialProducts={serializedProducts}
      savedProductIds={savedProductIds}
    />
  );
}

export default function UserProductsPage() {
  return (
    <Suspense fallback={<ProductsLoading />}>
      <ProductListSection />
    </Suspense>
  );
}
