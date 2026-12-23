import { createRemoteJWKSet, jwtVerify } from "jose";
import { bindings } from "./cloudflare";
export async function authorized(request: Request) {
  return authorizedHeaders(request.headers);
}
export async function authorizedHeaders(headers: Headers) {
  // En `next dev` el admin se abre sin login. `next build` fija NODE_ENV=production, así que en
  // preview y en producción siempre se pide Cloudflare Access.
  if (process.env.NODE_ENV === "development") return true;
  const env = await bindings();
  if (!env.ACCESS_TEAM_DOMAIN || !env.ACCESS_AUD) return false;
  const token = headers.get("Cf-Access-Jwt-Assertion");
  if (!token) return false;
  try {
    const issuer = `https://${env.ACCESS_TEAM_DOMAIN}`;
    const keys = createRemoteJWKSet(new URL(`${issuer}/cdn-cgi/access/certs`));
    // Quién entra lo decide la política de Cloudflare Access; aquí se valida que el token es suyo.
    await jwtVerify(token, keys, {
      issuer,
      audience: env.ACCESS_AUD,
      algorithms: ["RS256"],
    });
    return true;
  } catch {
    return false;
  }
}
export function sameOrigin(request: Request) {
  return request.headers.get("origin") === new URL(request.url).origin;
}
