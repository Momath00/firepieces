import { neighborhood } from "@/components/locations/routes";

// Page de quartier (en) — rendue à la demande (réponses API mises en cache côté serveur)
export const dynamic = "force-dynamic";
const route = neighborhood("en");
export const generateMetadata = route.generateMetadata;
export default route.Page;
