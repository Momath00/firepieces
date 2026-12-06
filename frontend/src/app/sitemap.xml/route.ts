import { sitemapIndex, sitemapNames, xml } from "@/lib/sitemap";

// Index des sitemaps : https://firepieces.ca/sitemap.xml
export const dynamic = "force-dynamic";

export async function GET() {
  return xml(sitemapIndex(await sitemapNames()));
}
