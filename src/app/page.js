import Home from '@/components/Home';
import connectDb from "@/lib/db";
import { publicCategories, publicFibers } from "@/lib/homeSections";
import Product from "@/models/product.model";
import User from "@/models/user.model";
import { auth } from "@/auth";
import { getImpact } from "@/lib/impact";
import React from 'react';

export const dynamic = "force-dynamic";

export const metadata = {
  title: { absolute: "KrisluxECO | Handmade Water Hyacinth Products from Bihar, India" },
  alternates: { canonical: "/" },
};

const page = async () => {
  await connectDb();

  const savedProductIds = [];

  // Fetch active products to show in the featured slider (up to 8 products)
  const products = await Product.find({ status: "active" })
    .sort({ createdAt: -1 })
    .limit(8)
    .lean();

  const serializedProducts = JSON.parse(JSON.stringify(products));

  // Both lists are managed in Admin > Home Sections
  const [categories, fibers] = await Promise.all([publicCategories(), publicFibers()]);

  const impact = await getImpact();

  return (
    <>
      <Home
        featuredProducts={serializedProducts}
        categories={categories}
        fibers={JSON.parse(JSON.stringify(fibers))}
        savedProductIds={savedProductIds}
        impact={impact}
      />
    </>
  );
};

export default page;