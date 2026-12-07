import { province } from "@/components/locations/routes";

// Page locale SEO (fr) — rendue à la demande (réponses API mises en cache côté serveur)
export const dynamic = "force-dynamic";
const route = province("fr");
export const generateMetadata = route.generateMetadata;
export default route.Page;
