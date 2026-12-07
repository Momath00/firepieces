import { neighborhood } from "@/components/locations/routes";

// Page de quartier (fr) — rendue à la demande (réponses API mises en cache côté serveur)
export const dynamic = "force-dynamic";
const route = neighborhood("fr");
export const generateMetadata = route.generateMetadata;
export default route.Page;
