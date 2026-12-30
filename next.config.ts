import type { NextConfig } from "next";

/**
 * Content Security Policy: the browser may only run and load things from our
 * own site, plus talk to our Supabase project (needed for passkeys). If
 * someone ever managed to inject code, it could not load more from elsewhere
 * or send data out to another server. Next.js itself uses inline scripts, so those stay
 * allowed; development also needs "eval" for its error overlay.
 */
const supabaseOrigin = process.env.NEXT_PUBLIC_SUPABASE_URL ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).origin : "";
const isDev = process.env.NODE_ENV === "development";
const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  `connect-src 'self' ${supabaseOrigin}${isDev ? " ws:" : ""}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join("; ");

/**
 * Next.js configuration for the Goodson Drug Co. ordering platform.
 *
 * We use the classic dynamic rendering model (no `cacheComponents`): any page
 * that reads the signed-in user's cookies renders fresh on every request.
 * That keeps one customer's data from ever being cached for another.
 */
const nextConfig: NextConfig = {
  // The outage tests build into their own folder so they never replace the real build.
  distDir: process.env.NEXT_DIST_DIR ?? ".next",
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  images: {
    // Product photographs are stored locally in /public/products.
    formats: ["image/avif", "image/webp"],
  },
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "Content-Security-Policy", value: contentSecurityPolicy },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
};

export default nextConfig;
