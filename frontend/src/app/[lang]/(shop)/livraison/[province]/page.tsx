import { province } from "@/components/locations/routes";

// Page locale SEO (fr) — générée à la demande puis mise en cache 24 h
export const revalidate = 86400;
const route = province("fr");
export const generateMetadata = route.generateMetadata;
export default route.Page;
