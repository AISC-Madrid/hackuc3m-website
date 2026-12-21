import { bindings } from "./cloudflare";

/** Interruptor de la inscripción. Hace falta también la web interna: el correo lleva a ella. */
export async function inscripcionAbierta() {
  const env = await bindings();
  return (env.INSCRIPCION_ABIERTA as string) === "si" && Boolean(env.INTERNA_URL as string);
}
