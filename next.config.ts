import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";
import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Cada worktree tiene su propio package-lock.json: fijamos la raíz aquí
  // para que Turbopack no suba al repositorio padre.
  turbopack: {
    root: path.resolve(__dirname),
  },
  output: "standalone",
};

// BASE_LOCAL: usar en local la base y los archivos de hackuc3m-internal (README).
initOpenNextCloudflareForDev(process.env.BASE_LOCAL ? { persist: { path: process.env.BASE_LOCAL } } : undefined);

export default nextConfig;
