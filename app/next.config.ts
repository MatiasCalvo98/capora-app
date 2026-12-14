import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  // El PDF de presupuestos se arma en el servidor con la librería tal cual viene.
  serverExternalPackages: ["@react-pdf/renderer"],
  // El logo del taller (hasta 1 MB) se sube con una Server Action.
  experimental: { serverActions: { bodySizeLimit: "2mb" } },
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
