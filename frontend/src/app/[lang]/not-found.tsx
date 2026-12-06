import Link from "next/link";

export default function NotFound() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 text-center">
      <p className="font-display text-7xl font-bold text-brand-600">404</p>
      <p className="text-zinc-500">Page introuvable · Page not found</p>
      <Link href="/" className="btn-dark">← FirePieces</Link>
    </div>
  );
}
