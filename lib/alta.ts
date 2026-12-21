// Alta de una inscripción, sin Next: recibe la base y el almacén para poder probarla (alta.test.ts).
// Las tablas son de hackuc3m-internal (migrations/0001 y 0002). Aquí solo se crean filas: verlas, editarlas y
// gestionarlas es cosa de la web interna.
import { errorDeCv, errorDeFoto, tipoDe, validarTodo, VERSION_TEXTOS, type DatosTodo, type Errores } from "./inscripcion.ts";

type Archivo = { bytes: Uint8Array; tipo: string };
export type Alta = { email: string; datos: DatosTodo; cv: Archivo & { nombre: string }; foto: Archivo | "github" | "iniciales" };

const HORA = 3_600_000;
const ENLACES_POR_HORA = 5;

async function leer(v: FormDataEntryValue | null) {
  if (!(v instanceof File) || !v.size) return null;
  const bytes = new Uint8Array(await v.arrayBuffer());
  return { bytes, tipo: tipoDe(bytes), nombre: v.name };
}

export async function validarAlta(f: FormData): Promise<{ alta: Alta; errores: null } | { alta: null; errores: Errores }> {
  const { datos, errores } = validarTodo(f);
  const correo = f.get("correo");
  const email = typeof correo === "string" ? correo.trim().toLowerCase() : "";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) || email.length > 254) errores.correo = "Revisa el correo: parece que falta algo.";
  if (f.get("privacidad") !== "on") errores.privacidad = "Marca la casilla de privacidad para seguir.";
  if (f.get("conducta") !== "on") errores.conducta = "Acepta el código de conducta para seguir.";

  const cv = await leer(f.get("cv"));
  const malCv = cv ? errorDeCv(cv.bytes.length, cv.tipo) : "Adjunta tu currículum en PDF.";
  if (malCv) errores.cv = malCv;

  const subida = f.get("foto") === "archivo" ? await leer(f.get("archivo")) : null;
  const malFoto = f.get("foto") !== "archivo" ? "" : subida ? errorDeFoto(subida.bytes.length, subida.tipo) : "Vuelve a elegir la foto.";
  if (malFoto) errores.foto = malFoto;

  if (Object.keys(errores).length) return { alta: null, errores };
  const foto = subida ? { bytes: subida.bytes, tipo: subida.tipo! } : f.get("foto") === "github" && datos.github ? "github" : "iniciales";
  return { alta: { email, datos, cv: { bytes: cv!.bytes, tipo: cv!.tipo!, nombre: cv!.nombre.slice(0, 120) }, foto }, errores: null };
}

const existe = (db: D1Database, email: string) => db.prepare("SELECT 1 FROM personas WHERE email = ?").bind(email).first();

/** true si la crea; false si ese correo ya tenía cuenta, y entonces no se toca nada. */
export async function crearInscripcion(db: D1Database, almacen: Pick<R2Bucket, "put" | "delete">, { email, datos: d, cv, foto }: Alta) {
  if (await existe(db, email)) return false;
  const subidas: string[] = [];
  const subir = async (carpeta: string, a: Archivo) => {
    const clave = `${carpeta}/${crypto.randomUUID()}`;
    subidas.push(clave);
    await almacen.put(clave, a.bytes, { httpMetadata: { contentType: a.tipo } });
    return clave;
  };
  try {
    const cvKey = await subir("cv", cv);
    const fotoKey = typeof foto === "string" ? foto : await subir("foto", foto);
    const permisos = ["privacidad", "conducta", ...(d.permisoDieta ? ["dieta"] : []), ...(d.permisoCv ? ["cv_empresa"] : [])];
    // Todo o nada: el batch de D1 es una transacción, y el correo único corta dos envíos a la vez.
    await db.batch([
      db.prepare("INSERT INTO personas (nombre, email) VALUES (?, ?)").bind([d.nombre, d.apellido1, d.apellido2].filter(Boolean).join(" "), email),
      db
        .prepare(
          `INSERT INTO inscripciones (persona_id, nombre, apellido1, apellido2, carrera, curso, universidad, texto, github, linkedin, talla, dieta, cv_key, cv_nombre, foto)
           SELECT id, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9, ?10, ?11, ?12, ?13, ?14, ?15 FROM personas WHERE email = ?1`,
        )
        .bind(email, d.nombre, d.apellido1, d.apellido2, d.carrera, d.curso, d.universidad, d.texto, d.github, d.linkedin, d.talla, d.dieta, cvKey, cv.nombre, fotoKey),
      ...permisos.map((tipo) =>
        db.prepare("INSERT INTO permisos (persona_id, tipo, version) SELECT id, ?2, ?3 FROM personas WHERE email = ?1").bind(email, tipo, VERSION_TEXTOS),
      ),
    ]);
    return true;
  } catch (e) {
    if (subidas.length) await almacen.delete(subidas);
    if (await existe(db, email)) return false;
    throw e;
  }
}

/** Token de un solo uso para /entrar/<token>, o null si no toca. El staff no: entra por Cloudflare Access. */
export async function crearEnlace(db: D1Database, email: string, dura: number, ahora = Date.now()) {
  const token = btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  const hash = [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, "0")).join("");
  const creado = await db
    .prepare(
      `INSERT INTO enlaces (hash, persona_id, creado_at, caduca_at)
       SELECT ?1, p.id, ?3, ?4 FROM personas p
       WHERE p.email = ?2 AND p.id NOT IN (SELECT persona_id FROM staff)
         AND (SELECT COUNT(*) FROM enlaces WHERE persona_id = p.id AND creado_at > ?5) < ?6
       RETURNING hash`,
    )
    .bind(hash, email, ahora, ahora + dura, ahora - HORA, ENLACES_POR_HORA)
    .first();
  return creado ? token : null;
}
