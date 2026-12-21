import { sameOrigin } from "@/lib/admin";
import { crearEnlace, crearInscripcion, validarAlta } from "@/lib/alta";
import { bindings } from "@/lib/cloudflare";
import { inscripcionEmail } from "@/lib/confirmation-email";
import { emailConfigured, enviarCorreo } from "@/lib/email";
import { inscripcionAbierta } from "@/lib/inscripcion-abierta";
import { demasiados } from "@/lib/limite";
import { readLimitedBytes } from "@/lib/request";

const MINUTO = 60_000;
// CV (5 MB), foto (3 MB) y texto.
const MAXIMO = 9_000_000;
const falla = (error: string, status: number) => Response.json({ error }, { status });

export async function POST(request: Request) {
  if (!sameOrigin(request)) return falla("Solicitud no válida.", 403);
  try {
    if (!(await inscripcionAbierta())) return falla("La inscripción está cerrada.", 409);
    const env = await bindings();
    if (await demasiados(env.DB, request, "inscripcion"))
      return falla("Demasiados intentos. Vuelve a intentarlo en diez minutos.", 429);
    const cuerpo = await readLimitedBytes(request, MAXIMO);
    if (!cuerpo) return falla("Los archivos pesan demasiado: 5 MB el currículum y 3 MB la foto.", 413);
    let f: FormData;
    try {
      f = await new Response(cuerpo as BodyInit, { headers: { "Content-Type": request.headers.get("content-type") ?? "" } }).formData();
    } catch {
      return falla("Revisa el formulario.", 400);
    }
    if (f.get("website")) return Response.json({ correo: true });
    const { alta, errores } = await validarAlta(f);
    if (!alta) return Response.json({ errores }, { status: 400 });

    const nueva = await crearInscripcion(env.DB, env.ARCHIVOS, alta);
    // Desde aquí la solicitud está guardada: si el correo falla, se dice, pero no se pierde nada.
    // La respuesta no distingue si el correo ya estaba inscrito.
    let correo = true;
    try {
      const token = await crearEnlace(env.DB, alta.email, nueva ? 7 * 24 * 60 * MINUTO : 15 * MINUTO);
      if (token) {
        const url = `${env.INTERNA_URL}/entrar/${token}`;
        if (emailConfigured(env)) correo = (await enviarCorreo(env, alta.email, inscripcionEmail(url, nueva))).ok;
        else if (process.env.NODE_ENV === "development") console.log(`Enlace para ${alta.email}: ${url}`);
        else correo = false;
      }
    } catch {
      correo = false;
    }
    if (!correo) console.error("inscripcion_correo_fallido");
    return Response.json({ correo });
  } catch (error) {
    console.error("inscripcion_fallida", { type: error instanceof Error ? error.name : "unknown" });
    return falla("No hemos podido guardar tu solicitud. Inténtalo de nuevo en unos minutos.", 503);
  }
}
