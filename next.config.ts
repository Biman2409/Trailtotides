import type { NextConfig } from "next";

// Where the site loads things from: Supabase (data, auth, photos), Google sign-in, the map's
// tiles and place search, the weather panel, and Leaflet's stylesheet. Images may come from any
// https host (operator logos, Unsplash, map tiles).
const CSP = [
  "default-src 'self'",
  // The dev server's hot reload runs code through eval; the live site never needs it
  `script-src 'self' 'unsafe-inline'${process.env.NODE_ENV === "development" ? " 'unsafe-eval'" : ""} https://accounts.google.com https://va.vercel-scripts.com https://unpkg.com https://api.mapbox.com`,
  "style-src 'self' 'unsafe-inline' https://unpkg.com https://api.mapbox.com https://accounts.google.com",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data:",
  "connect-src 'self' https://*.supabase.co wss://*.supabase.co https://accounts.google.com https://nominatim.openstreetmap.org https://api.open-meteo.com https://archive-api.open-meteo.com https://tiles.openfreemap.org https://server.arcgisonline.com https://s3.amazonaws.com https://api.mapbox.com https://events.mapbox.com https://vitals.vercel-insights.com",
  "frame-src https://accounts.google.com",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'self'",
  "report-uri /api/csp-report",
].join("; ");

// Filtered, searched and map-positioned variants of a listing page show the same page as the clean
// one (their canonical): keep them out of the index, but follow their links. These are the address
// parameters the listing pages read; add a new one here when a page starts using it.
const LISTING_PARAMS = [
  "q", "type", "state", "subRegion", "difficulty", "dur", "month", "max", "ace", "editor", // shared filters
  "region", "sort", "view", "show", "saved", "scroll", // Explore
  "a", "group", "only", "near", "r", "nn", // Map
  "activity", // Stories
];

const nextConfig: NextConfig = {
  // The styles travel inside the page. It's about 29 KB more on each page loaded, but a phone on a slow
  // line draws the page in about 1 s instead of 3: nothing shows until the styles are in, and as a
  // file of their own they share the line with every script (measured 31 Dec 2026)
  experimental: { inlineCss: true },
  // Don't advertise the framework in every response
  poweredByHeader: false,
  async rewrites() {
    return {
      // Adventure photos: the AVIF copy, about half the size, for browsers that take it (nearly all)
      beforeFiles: [{ source: "/photos/:name.webp", has: [{ type: "header" as const, key: "accept", value: ".*image/avif.*" }], destination: "/photos/:name.avif" }],
      afterFiles: [],
      fallback: [],
    };
  },
  async redirects() {
    return [
      // The rafting guide now lives on the rafting activity page, with the rest of the full guides
      { source: "/adventurepedia/river-rafting", destination: "/adventurepedia/activities/river-rafting", permanent: true },
      // Old addresses of the offline maps guide (Trailpedia is now Adventurepedia). The query
      // string, such as ?trek=, carries over on its own
      { source: "/guides/offline-maps", destination: "/adventurepedia/offline-maps", permanent: true },
      { source: "/trailpedia/offline-maps", destination: "/adventurepedia/offline-maps", permanent: true },
      { source: "/trailpedia", destination: "/adventurepedia", permanent: true },
      // Shortened addresses people try: each has pages under it but none of its own
      { source: "/experiences", destination: "/explore", permanent: true },
      { source: "/:list(wishlist|triplog|passport)", destination: "/profile", permanent: false },
    ];
  },
  async headers() {
    return [
      {
        // Apply security headers to pages only — NOT to _next/image or API routes
        source: "/((?!_next/image|_next/static|api/).*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options",        value: "SAMEORIGIN" },
          { key: "X-XSS-Protection",       value: "1; mode=block" },
          { key: "Referrer-Policy",        value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy",     value: "camera=(), microphone=(), geolocation=(self)" },
          // Enforced since 21 Dec 2026, after a sweep of the live site (pages, map, 3D trail, weather,
          // Google sign-in) found nothing the policy would block. Anything blocked is still reported
          // to /api/csp-report, so a host the site newly needs shows up in the Vercel logs.
          { key: "Content-Security-Policy", value: CSP },
        ],
      },
      ...LISTING_PARAMS.map((key) => ({
        source: "/(explore|map|stories|operators|destinations|adventurepedia/treks)",
        has: [{ type: "query" as const, key }],
        headers: [{ key: "X-Robots-Tag", value: "noindex, follow" }],
      })),
      {
        // Ready-sized adventure photos: a replaced photo gets a new name, so browsers can keep these
        source: "/photos/:file*",
        headers: [{ key: "Cache-Control", value: "public, max-age=2592000, stale-while-revalidate=31536000" }, { key: "Vary", value: "Accept" }],
      },
      {
        // Sitemap and robots should be cached but refreshed periodically
        source: "/(sitemap.xml|robots.txt|manifest.json)",
        headers: [
          { key: "Cache-Control", value: "public, max-age=86400" },
        ],
      },
    ];
  },
  images: {
    // Resizing goes to Supabase / Unsplash instead of Vercel's optimizer, whose
    // Hobby quota ran out (uncached sizes returned 402). See src/lib/imageLoader.ts.
    loader: "custom",
    loaderFile: "./src/lib/imageLoader.ts",
    // Serve WebP (with AVIF fallback) for all Next.js Image components
    formats: ["image/webp", "image/avif"],
    deviceSizes: [640, 750, 828, 1080, 1200, 1920, 2048, 3840],
    imageSizes: [16, 32, 48, 64, 96, 128, 256, 384],
    qualities: [60, 75, 90, 100],
    // Minimize revalidation overhead for static adventure images
    minimumCacheTTL: 86400,
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '*.supabase.co',
        pathname: '/storage/v1/object/public/**',
      },
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',
      },
    ],
  },
  // Turbopack (npm run dev) doesn't always apply images.loaderFile on its own, and every
  // <Image> then failed with "missing loader prop"; point it at the loader explicitly
  turbopack: {
    resolveAlias: {
      "next/dist/shared/lib/image-loader": "./src/lib/imageLoader.ts",
    },
  },
  // Compress responses
  compress: true,
} as NextConfig;

export default nextConfig;
