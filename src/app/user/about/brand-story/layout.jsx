import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Our Story — From River Weed to Ten-Fiber Eco-Luxury",
  description: "How KrisluxECO evolved from rescuing water hyacinth in Bihar's wetlands to uniting ten natural & upcycled fibers handcrafted by rural women artisans.",
  path: "/user/about/brand-story",
  keywords: ["KrisluxECO story", "natural fiber craft story", "water hyacinth craft story", "Begusarai handicrafts"],
});

export default function Layout({ children }) {
  return children;
}
