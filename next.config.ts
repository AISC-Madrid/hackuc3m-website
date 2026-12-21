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

export default async function config() {
  const path = process.env.BASE_LOCAL;
  // BASE_LOCAL: usar en local la base y los archivos de hackuc3m-internal (README). Hay que esperar: una petición
  // que llegue antes abriría la base propia de esta web.
  if (path) await initOpenNextCloudflareForDev({ persist: { path } });
  else initOpenNextCloudflareForDev();
  return nextConfig;
}
