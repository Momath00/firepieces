/** URL publique du site (sitemap, balises canoniques, données structurées). */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");
export const absolute = (path: string) => `${SITE_URL}${path}`;
