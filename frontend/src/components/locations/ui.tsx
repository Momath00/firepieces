import { ChevronRight } from "lucide-react";
import Link from "next/link";
import { absolute } from "@/lib/site";

/** Données structurées schema.org (JSON-LD). */
export function JsonLd({ data }: { data: object }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}

export function Breadcrumbs({ items }: { items: { label: string; href: string }[] }) {
  return (
    <>
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1 text-sm text-zinc-500">
        {items.map((it, i) => (
          <span key={it.href} className="flex items-center gap-1">
            {i > 0 && <ChevronRight className="size-3.5 text-zinc-300" />}
            {i < items.length - 1 ? <Link href={it.href} className="hover:text-zinc-900">{it.label}</Link> : <span className="text-zinc-900">{it.label}</span>}
          </span>
        ))}
      </nav>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "BreadcrumbList",
          itemListElement: items.map((it, i) => ({ "@type": "ListItem", position: i + 1, name: it.label, item: absolute(it.href) })),
        }}
      />
    </>
  );
}
