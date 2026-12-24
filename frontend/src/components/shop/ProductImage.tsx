import clsx from "clsx";
import { CategoryIcon } from "@/components/ui/CategoryIcon";

/**
 * Image produit, ou visuel de remplacement avec l'icône de la catégorie.
 * `padding` remplace la marge par défaut : la passer dans `className` ne suffit pas (`p-6` l'emporterait
 * dans le CSS et ne laisserait aucune place à l'image dans une vignette).
 */
export function ProductImage({
  src, alt, icon, className, label, padding,
}: { src: string | null; alt: string; icon?: string; className?: string; label?: string; padding?: string }) {
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt={alt} className={clsx("h-full w-full object-contain mix-blend-multiply", padding ?? "p-6", className)} />;
  }
  return (
    <div className={clsx("flex h-full w-full flex-col items-center justify-center gap-2 bg-gradient-to-br from-zinc-100 to-zinc-200/70 text-zinc-400", padding, className)}>
      <CategoryIcon name={icon ?? ""} className="size-12" />
      {label && <span className="text-xs font-medium">{label}</span>}
    </div>
  );
}
