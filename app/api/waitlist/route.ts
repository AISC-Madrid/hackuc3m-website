import { readLimitedText } from "@/lib/request";
import { bindings } from "@/lib/cloudflare";
import { readContent } from "@/lib/content";
import { emailConfigured, sendConfirmation } from "@/lib/email";
import { sameOrigin } from "@/lib/admin";
import { demasiados } from "@/lib/limite";
import { etiquetaValida } from "@/lib/procedencia";

export async function POST(request: Request) {
  if (!sameOrigin(request))
    return Response.json({ error: "Solicitud no válida." }, { status: 403 });
  try {
    const body = await readLimitedText(request, 3000);
    if (body === null) return new Response(null, { status: 413 });
    if (body.length > 3000) return new Response(null, { status: 413 });
    let data: Record<string, unknown>;
    try {
      data = JSON.parse(body);
    } catch {
      return Response.json({ error: "Revisa el formulario." }, { status: 400 });
    }
    if (!data || typeof data !== "object")
      return new Response(null, { status: 400 });
    if (data.website) return Response.json({ message: "Solicitud recibida." });
    const email =
      typeof data.email === "string" ? data.email.trim().toLowerCase() : "";
    const name = typeof data.name === "string" ? data.name.trim() : "";
    const referral = etiquetaValida(data.referral);
    if (
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      email.length > 254 ||
      name.length > 100 ||
      data.consent !== "yes"
    )
      return Response.json(
        {
          error:
            "Introduce un email válido y acepta la política de privacidad.",
        },
        { status: 400 },
      );
    const env = await bindings();
    if (!(await readContent()).waitlistOpen)
      return Response.json(
        { error: "La lista de espera está cerrada." },
        { status: 409 },
      );
    if (await demasiados(env.DB, request))
      return Response.json(
        { error: "Demasiados intentos. Vuelve a intentarlo en diez minutos." },
        { status: 429, headers: { "Retry-After": "600" } },
      );
    const row = await env.DB.prepare(
      "INSERT INTO waitlist (email, name, consent_version, referral) VALUES (?, ?, '2026-10-26', ?) ON CONFLICT(email) DO NOTHING RETURNING id",
    )
      .bind(email, name, referral)
      .first<{ id: number }>();
    // The unique email and immutable joining time preserve priority on retries.
    if (row && emailConfigured(env)) {
      try {
        if (!(await sendConfirmation(row.id, email)))
          console.error("waitlist_confirmation_failed", { id: row.id });
      } catch {
        console.error("waitlist_confirmation_failed", { id: row.id });
      }
    }
    return Response.json({
      message:
        "Hemos guardado tu preinscripción. Te enviaremos el enlace cuando abramos inscripciones y tendrás prioridad para apuntarte. Si ya te habías preinscrito, conservas tu prioridad original.",
    });
  } catch (error) {
    console.error("waitlist_save_failed", {
      type: error instanceof Error ? error.name : "unknown",
    });
    return Response.json(
      {
        error:
          "No hemos podido guardar tu email. Inténtalo de nuevo en unos minutos.",
      },
      { status: 503 },
    );
  }
}
