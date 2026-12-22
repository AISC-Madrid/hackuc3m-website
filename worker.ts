// Punto de entrada del Worker: envuelve el de OpenNext para servir la portada desde la Cache API.
// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-ignore: lo genera `opennextjs-cloudflare build`
import { default as opennext } from "./.open-next/worker.js";
import { cachePortada, clavePortada, PORTADA_TTL } from "./lib/cache-portada";

// Solo el HTML de la portada: ni peticiones RSC (navegación del cliente), ni query, ni otros métodos.
function esPortada(request: Request) {
  const url = new URL(request.url);
  return request.method === "GET" && url.pathname === "/" && url.search === "" && !request.headers.has("rsc");
}

export default {
  async fetch(request, env, ctx) {
    if (!esPortada(request)) return opennext.fetch(request, env, ctx);
    const cache = cachePortada();
    const clave = clavePortada(new URL(request.url).origin, env.CF_VERSION_METADATA.id);
    const guardada = await cache.match(clave);
    if (guardada) {
      // Al navegador, las mismas cabeceras que sin caché: que no guarde la portada.
      const r = new Response(guardada.body, guardada);
      r.headers.set("Cache-Control", "private, no-cache, no-store, max-age=0, must-revalidate");
      r.headers.set("X-Portada", "HIT");
      return r;
    }
    const respuesta: Response = await opennext.fetch(request, env, ctx);
    if (respuesta.status !== 200 || respuesta.headers.has("set-cookie")) return respuesta;
    const copia = new Response(respuesta.clone().body, respuesta);
    copia.headers.set("Cache-Control", `public, max-age=${PORTADA_TTL}`);
    ctx.waitUntil(cache.put(clave, copia));
    const r = new Response(respuesta.body, respuesta);
    r.headers.set("X-Portada", "MISS");
    return r;
  },
} satisfies ExportedHandler<CloudflareEnv>;
