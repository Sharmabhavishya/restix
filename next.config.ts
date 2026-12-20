import type { NextConfig } from "next";
import { networkInterfaces } from "node:os";

// `next dev` only serves its scripts to localhost unless told otherwise, so a phone on the same
// Wi-Fi (opening http://<this computer's address>:3000) got the page but none of its JavaScript:
// no menu, no buttons. Allow this machine's own private network addresses, read at start-up so a
// new Wi-Fi address works after a restart. Dev only: production builds ignore this option.
function lanAddresses(): string[] {
  return Object.values(networkInterfaces())
    .flat()
    .filter((i): i is NonNullable<typeof i> => Boolean(i) && i!.family === "IPv4" && !i!.internal)
    .map((i) => i.address)
    .filter((a) => /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(a));
}

// Almost every page depends on who is signed in, so ResTix uses classic dynamic
// rendering instead of Cache Components (see docs/ARCHITECTURE.md).

const https = (process.env.APP_URL ?? "").startsWith("https://");

// The Content-Security-Policy is set per request (with a nonce) in src/proxy.ts.
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  ...(https ? [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" }] : []),
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  allowedDevOrigins: process.env.NODE_ENV === "production" ? [] : lanAddresses(),
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  // The ticket picture in emails reads these at run time (src/mail/art.tsx). Scope only to routes that send mail
  // so lightweight routes (/, /api/warm, /api/track, /event-cover, legal pages) don't carry ~5.8 MB of extra assets.
  outputFileTracingIncludes: {
    "/api/cron/maintenance": ["./src/assets/events/*.jpg", "./src/assets/fonts/*-mail.ttf", "./public/colleges/*.webp"],
    "/auth/callback": ["./src/assets/fonts/*-mail.ttf"],
    "/sign-in": ["./src/assets/fonts/*-mail.ttf"],
    "/sell": ["./src/assets/events/*.jpg", "./src/assets/fonts/*-mail.ttf", "./public/colleges/*.webp"],
    "/selling": ["./src/assets/events/*.jpg", "./src/assets/fonts/*-mail.ttf", "./public/colleges/*.webp"],
    "/listings/[id]": ["./src/assets/events/*.jpg", "./src/assets/fonts/*-mail.ttf", "./public/colleges/*.webp"],
    "/listings/[id]/edit": ["./src/assets/events/*.jpg", "./src/assets/fonts/*-mail.ttf", "./public/colleges/*.webp"],
    "/inquiries": ["./src/assets/events/*.jpg", "./src/assets/fonts/*-mail.ttf", "./public/colleges/*.webp"],
    "/events": ["./src/assets/events/*.jpg", "./src/assets/fonts/*-mail.ttf", "./public/colleges/*.webp"],
    "/admin": ["./src/assets/events/*.jpg", "./src/assets/fonts/*-mail.ttf", "./public/colleges/*.webp"],
    "/admin/**": ["./src/assets/events/*.jpg", "./src/assets/fonts/*-mail.ttf", "./public/colleges/*.webp"],
  },
  experimental: {
    // Going back to a page seen in the last half minute shows it at once. Any change made in the app clears this.
    staleTimes: { dynamic: 30 },
    // Room for an event cover (shrunk in the browser to ~1600px WebP; capped again on the server).
    serverActions: { bodySizeLimit: "1.5mb" },
  },
  // Free-tier friendly: free hosts meter image transformations, so ask for few sizes, one
  // modern format, and keep each result cached for a month. Our photos never change in place
  // (a new photo is a new file), so long caching is safe.
  images: {
    formats: ["image/webp"],
    deviceSizes: [640, 828, 1200, 1920],
    imageSizes: [128, 256, 384],
    qualities: [75],
    minimumCacheTTL: 60 * 60 * 24 * 31,
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // Clips and posters: cache hard at the CDN and in the browser; renaming a file busts it.
      { source: "/media/:file*", headers: [{ key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=2592000" }] },
      // College marks are static monochrome WebP crests; cache immutably at CDN and browser.
      { source: "/colleges/:path*", headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }] },
    ];
  },
};

export default nextConfig;
