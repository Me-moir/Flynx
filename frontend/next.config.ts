import type { NextConfig } from "next";

// The FLYNX portals are client-rendered pages that call the ASP.NET Core API with the
// signed-in user's Supabase token, so server prerendering (Cache Components / PPR) gives
// no benefit here and is left off.
const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  turbopack: {
    // Keep Turbopack inside this folder even if a stray lockfile exists higher up.
    root: __dirname,
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
