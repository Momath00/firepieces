import { redirect } from "next/navigation";

/** La création se fait dans une fenêtre par étapes, ouverte depuis la liste des produits. */
export default async function NewProductPage({ params }: { params: Promise<{ lang: string }> }) {
  const { lang } = await params;
  redirect(`/${lang}/admin/products?new=1`);
}
