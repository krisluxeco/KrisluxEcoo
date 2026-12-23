import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "About Us — Multi-Fiber Craft by Women Artisans of Bihar",
  description: "KrisluxECO began in 2023 at IIT Patna turning invasive water hyacinth into handmade goods, and grew into a 10-fiber rural artisan house crafting with Kauna Grass, Sitalpati, Bamboo, Cane, Hemp, Sabai, Jute, Banana Fiber & Milkweed.",
  path: "/user/about",
  keywords: ["about KrisluxECO", "Bihar women artisans", "natural fiber handicrafts India", "water hyacinth startup India"],
});

export default function Layout({ children }) {
  return children;
}
