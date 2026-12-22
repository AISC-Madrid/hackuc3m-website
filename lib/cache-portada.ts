// Caché de la portada en el centro de datos de Cloudflare (Cache API).
// La portada lee D1 y se renderiza en cada visita; guardada aquí, una visita solo la renderiza
// si no hay copia de menos de PORTADA_TTL segundos en ese centro de datos. Los tracks y la cinta
// se barajan al renderizar: con la caché, el orden cambia cada PORTADA_TTL en vez de en cada visita.
export const PORTADA_TTL = 60;

// La clave lleva la versión desplegada: tras un despliegue no se sirve HTML que apunte a chunks viejos.
export function clavePortada(origen: string, version: string) {
  return new Request(`${origen}/?__portada=${encodeURIComponent(version)}`);
}

export function cachePortada() {
  return (caches as unknown as { default: Cache }).default;
}

// Publicar en el editor borra la copia del centro de datos desde el que se publica (el resto caduca
// solo en PORTADA_TTL segundos): quien publica ve el cambio al recargar.
export async function olvidarPortada(request: Request, env: CloudflareEnv) {
  await cachePortada().delete(clavePortada(new URL(request.url).origin, env.CF_VERSION_METADATA.id));
}
