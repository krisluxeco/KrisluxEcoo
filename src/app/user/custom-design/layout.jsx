import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Custom Designs — Made-to-Order Natural Fiber Products",
  description: "Request custom sizes, shapes and designs across 10 natural fibers — water hyacinth, kauna, sitalpati, bamboo, cane, hemp, sabai, jute, banana fiber & milkweed — for hotels, retail and corporate gifting.",
  path: "/user/custom-design",
  keywords: ["custom natural fiber basket", "custom water hyacinth basket", "made to order handicrafts", "custom hotel decor"],
});

export default function Layout({ children }) {
  return children;
}
