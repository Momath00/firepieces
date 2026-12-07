import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV === "development";
const origin = (url?: string) => {
  try {
    return url ? new URL(url).origin : "";
  } catch {
    return "";
  }
};
// L'API (photos produits, requêtes du navigateur) est sur un autre domaine que le site
const api = origin(process.env.NEXT_PUBLIC_API_URL) || "http://localhost:8000";

// Stripe : https://docs.stripe.com/security/guide#content-security-policy
const stripe = {
  script: "https://js.stripe.com https://*.js.stripe.com",
  frame: "https://js.stripe.com https://*.js.stripe.com https://hooks.stripe.com",
  connect: "https://api.stripe.com https://*.stripe.com",
};

/**
 * Politique de sécurité du contenu (sans nonce : les pages de zones restent en cache).
 * Bloque les scripts, cadres et envois de formulaires vers des domaines non autorisés,
 * et interdit l'intégration du site dans une autre page (clickjacking).
 */
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' ${stripe.script}${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob: ${api} https://*.stripe.com`,
  "font-src 'self' data:",
  `connect-src 'self' ${api} ${stripe.connect}${isDev ? " ws: http://localhost:*" : ""}`,
  `frame-src ${stripe.frame}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  ...(isDev ? [] : ["upgrade-insecure-requests"]),
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: 'camera=(), microphone=(), geolocation=(), payment=(self "https://js.stripe.com")' },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
  ...(isDev ? [] : [{ key: "Strict-Transport-Security", value: "max-age=31536000" }]),
];

const nextConfig: NextConfig = {
  output: "standalone",
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
