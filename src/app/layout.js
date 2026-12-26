import LayoutWrapper from "@/components/LayoutWrapper";
import { ArtisansProvider } from "@/context/ArtisansContext";
import { getArtisans } from "@/lib/artisans";
import GoToTop from "@/components/GoToTop";
import "./globals.css";
import { Playfair_Display, Montserrat } from "next/font/google";
import JsonLd from "@/components/JsonLd";
import { SITE_URL, CORE_KEYWORDS, organizationJsonLd, websiteJsonLd } from "@/lib/seo";

const playfair = Playfair_Display({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-playfair",
  display: "swap",
});

const montserrat = Montserrat({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
  variable: "--font-montserrat",
  display: "swap",
});

export const metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "KrisluxECO | Handcrafted Natural Fiber & Eco-Luxury Products from India",
    template: "%s | KrisluxECO",
  },
  description:
    "Handcrafted eco-luxury baskets, planters, storage, trays, hotel décor and corporate gifts across 10 natural fibers — Water Hyacinth, Kauna Grass, Sitalpati, Bamboo, Cane, Hemp, Sabai, Jute, Banana Fiber & Milkweed — woven by rural artisans in Bihar, India.",
  keywords: CORE_KEYWORDS,
  applicationName: "KrisluxECO",
  authors: [{ name: "KrisluxECO" }],
  creator: "KrisluxECO",
  publisher: "KrisluxECO",
  category: "Home & Garden",
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1, "max-video-preview": -1 },
  },
  openGraph: {
    title: "KrisluxECO | Handcrafted Natural Fiber & Eco-Luxury Products from India",
    description:
      "Handwoven baskets, planters, hotel décor and corporate gifts across 10 natural fibers by rural artisans in Bihar. Delivered across India.",
    url: SITE_URL,
    siteName: "KrisluxECO",
    images: [{ url: "/images/hero/hero_hover_quality.jpg", width: 1200, height: 630, alt: "KrisluxECO handcrafted natural fiber eco-luxury interiors" }],
    locale: "en_IN",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "KrisluxECO | Handcrafted Natural Fiber & Eco-Luxury Products from India",
    description: "Handwoven baskets, planters, hotel décor and corporate gifts across 10 natural fibers, delivered across India.",
    images: ["/images/hero/hero_hover_quality.jpg"],
  },
  verification: {
    // Add these in your hosting environment after claiming the site in each console
    google: process.env.GOOGLE_SITE_VERIFICATION || undefined,
    other: process.env.BING_SITE_VERIFICATION ? { "msvalidate.01": process.env.BING_SITE_VERIFICATION } : undefined,
  },
  other: { "geo.region": "IN-BR", "geo.placename": "Begusarai, Bihar, India" },
};

// Saving in the admin updates pages at once. This also repairs pages built while the database was unreachable.
export const revalidate = 300;

export const viewport = { themeColor: "#0D140F" };

export default async function RootLayout({ children }) {
  const artisans = await getArtisans();
  return (
    <html lang="en-IN" className={`${playfair.variable} ${montserrat.variable}`}>
      <body className="min-h-full flex flex-col font-sans bg-[#FAF7F2] text-[#1C1C1A]">
        <JsonLd data={[organizationJsonLd(), websiteJsonLd()]} />
        <ArtisansProvider value={artisans}>
          <LayoutWrapper>
            {children}
            <GoToTop />
          </LayoutWrapper>
        </ArtisansProvider>
      </body>
    </html>
  );
}
