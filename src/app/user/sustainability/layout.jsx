import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Sustainability & Impact — Circular Fibers, Cleaner Rivers & Women's Livelihoods",
  description: "Our environmental and social impact across 10 natural and upcycled fibers: clearing invasive water hyacinth, upcycling banana stems, replacing plastic with biodegradable goods, and supporting rural women artisans.",
  path: "/user/sustainability",
  keywords: ["sustainable products India", "plastic-free alternatives", "natural fiber handicrafts", "social impact handicrafts"],
});

export default function Layout({ children }) {
  return children;
}
