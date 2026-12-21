/** Más de 60 envíos en diez minutos desde la misma IP. Se guarda un hash que caduca, nunca la IP. */
export async function demasiados(db: D1Database, request: Request, que = "") {
  const ip = request.headers.get("cf-connecting-ip") || "local";
  const bucket = Math.floor(Date.now() / 600000);
  const hash = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`${que}${ip}:${bucket}`));
  const key = Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, "0")).join("");
  const now = Math.floor(Date.now() / 1000);
  const rate = await db
    .prepare(
      "INSERT INTO signup_limits (key, expires_at) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET requests = requests + 1 RETURNING requests",
    )
    .bind(key, now + 600)
    .first<{ requests: number }>();
  if (!rate || rate.requests > 60) return true;
  await db.prepare("DELETE FROM signup_limits WHERE expires_at < ?").bind(now).run();
  return false;
}
