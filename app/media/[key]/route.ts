import { getCloudflareContext } from "@opennextjs/cloudflare";
import { CLAVE_MEDIA } from "@/lib/empresas";

// Sirve los ficheros públicos del bucket (logos). Las claves llevan un UUID y no se reescriben,
// así que se cachean para siempre. La CSP con sandbox impide que un SVG ejecute nada si se abre suelto.
// La respuesta de un Worker no pasa por la caché de Cloudflare: la guardamos a mano en la del centro
// de datos (Cache API) para no leer R2 en cada visita.
export async function GET(request: Request, { params }: { params: Promise<{ key: string }> }) {
  const { key } = await params;
  if (!CLAVE_MEDIA.test(key)) return new Response(null, { status: 404 });
  const cache = (caches as unknown as { default: Cache }).default;
  const clave = new Request(request.url);
  const guardada = await cache.match(clave).catch(() => undefined);
  if (guardada) return guardada;
  const { env, ctx } = await getCloudflareContext({ async: true });
  const objeto = await env.MEDIA.get(key);
  if (!objeto) return new Response(null, { status: 404 });
  const respuesta = new Response(objeto.body, {
    headers: {
      "Content-Type": objeto.httpMetadata?.contentType ?? "application/octet-stream",
      "Cache-Control": "public, max-age=31536000, immutable",
      "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; sandbox",
      "X-Content-Type-Options": "nosniff",
    },
  });
  ctx.waitUntil(cache.put(clave, respuesta.clone()).catch(() => {}));
  return respuesta;
}
