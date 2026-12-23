import BlogListing from "@/components/BlogListClient";
import JsonLd from "@/components/JsonLd";
import { getAllPosts } from "@/lib/blogData";
import { pageMetadata, breadcrumbJsonLd, absoluteUrl, SITE_URL } from "@/lib/seo";

export const revalidate = 300;

export const metadata = pageMetadata({
  title: "Journal — Natural Fiber Craft, Sustainable Décor & Buying Guides",
  description:
    "Guides and stories from KrisluxECO: natural & upcycled fibers (water hyacinth, kauna, sitalpati, bamboo, cane, hemp, sabai, jute, banana fiber & milkweed), basket care, eco-friendly hotel décor, corporate gifting and bulk buying tips.",
  path: "/blog",
  keywords: ["natural fiber blog", "water hyacinth blog", "sustainable living India", "eco-friendly decor guide", "handicraft buying guide"],
});

export default async function BlogPage() {
  const posts = await getAllPosts();

  return (
    <>
      <JsonLd
        data={[
          breadcrumbJsonLd([
            { name: "Home", path: "/" },
            { name: "Journal", path: "/blog" },
          ]),
          {
            "@context": "https://schema.org",
            "@type": "Blog",
            "@id": `${SITE_URL}/blog#blog`,
            name: "The KrisluxECO Journal",
            url: absoluteUrl("/blog"),
            publisher: { "@id": `${SITE_URL}/#organization` },
            blogPost: posts.slice(0, 20).map((p) => ({
              "@type": "BlogPosting",
              headline: p.title,
              url: absoluteUrl(`/blog/${p.slug}`),
              datePublished: p.createdAt,
            })),
          },
        ]}
      />
      <BlogListing initialBlogs={posts} />
    </>
  );
}
