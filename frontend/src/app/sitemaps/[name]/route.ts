import { cityEntries, neighborhoodEntries, pageEntries, urlset, xml } from "@/lib/sitemap";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, { params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  if (name === "pages.xml") return xml(urlset(await pageEntries()));
  if (name === "neighborhoods.xml") return xml(urlset(await neighborhoodEntries()));
  const m = name.match(/^cities-(\d+)\.xml$/);
  if (m) {
    const entries = await cityEntries(Number(m[1]));
    if (entries.length) return xml(urlset(entries));
  }
  return new Response("Not found", { status: 404 });
}
