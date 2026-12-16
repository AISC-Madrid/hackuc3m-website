import { initOpenNextCloudflareForDev } from "@opennextjs/cloudflare";
import path from "node:path";
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Cada worktree tiene su propio package-lock.json: fijamos la raíz aquí
  // para que Turbopack no suba al repositorio padre.
  turbopack: {
    root: path.resolve(__dirname),
    // Los textos de contenido/*.md entran en el bundle como string: el Worker de Cloudflare no
    // tiene sistema de ficheros, así que no se pueden leer del disco al servir la página.
    rules: {
      "*.md": { type: "text" },
    },
  },
  output: "standalone",
};

initOpenNextCloudflareForDev();

export default nextConfig;
