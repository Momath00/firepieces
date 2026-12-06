import { neighborhood } from "@/components/locations/routes";

// Page de quartier (en) — générée à la demande puis mise en cache 24 h
export const revalidate = 86400;
const route = neighborhood("en");
export const generateMetadata = route.generateMetadata;
export default route.Page;
