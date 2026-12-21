// Campos y reglas de la inscripción, sin Next ni base de datos.
// hackuc3m-website tiene una copia (lib/inscripcion.ts) para el formulario de alta: si cambia una, cambia la otra.
export const CURSOS = ["1.º", "2.º", "3.º", "4.º", "5.º o más", "Máster", "Doctorado"];
export const TALLAS = ["XS", "S", "M", "L", "XL", "XXL"];
export const UC3M = "Universidad Carlos III de Madrid";
export const CV_MAX = 5_000_000;
export const FOTO_MAX = 3_000_000;
/** Versión de los textos que se aceptan. Cambia cuando el equipo apruebe la privacidad definitiva. */
export const VERSION_TEXTOS = "borrador-2026-12-21";

export const ESTADOS = {
  pendiente: "Pendiente",
  espera: "Lista de espera",
  aceptada: "Aceptada",
  rechazada: "Rechazada",
  confirmada: "Confirmada",
  cancelada: "Cancelada",
} as const;
export type Estado = keyof typeof ESTADOS;
/** Los que pone la organización. Confirmar y cancelar son cosa de la persona. */
export const DECISIONES = ["aceptada", "espera", "rechazada", "pendiente"] as const satisfies Estado[];
export type Decision = (typeof DECISIONES)[number];

/** Todo hasta que la organización revisa; después, talla, dieta y permisos; sin plaza posible, nada. */
export function editable(estado: Estado): "todo" | "parte" | "nada" {
  if (estado === "pendiente") return "todo";
  return estado === "rechazada" || estado === "cancelada" ? "nada" : "parte";
}

export type DatosParte = { talla: string; dieta: string; permisoDieta: boolean; permisoCv: boolean };
export type DatosTodo = DatosParte & {
  nombre: string;
  apellido1: string;
  apellido2: string;
  carrera: string;
  curso: string;
  universidad: string;
  texto: string;
  github: string;
  linkedin: string;
};
export type Errores = Record<string, string>;

const PERFIL = {
  github: { quita: /^.*github\.com\/+/i, vale: /^[a-z\d][a-z\d-]{0,38}$/i, err: "Ese enlace no parece un perfil de GitHub." },
  linkedin: { quita: /^.*linkedin\.com\/+in\/+/i, vale: /^[^\s/.:@"<>]{3,100}$/, err: "Ese enlace no parece un perfil de LinkedIn." },
};

/** Usuario a partir de lo que se escriba: usuario, @usuario o enlace. Vacío si no vale. */
export function usuario(red: keyof typeof PERFIL, texto: string) {
  let u = texto.trim().replace(PERFIL[red].quita, "").replace(/^@/, "").split(/[/?#]/)[0];
  try {
    u = decodeURIComponent(u);
  } catch {}
  return PERFIL[red].vale.test(u) ? u : "";
}

const linea = (f: FormData, k: string) => {
  const v = f.get(k);
  return typeof v === "string" ? v.trim().replace(/\s+/g, " ") : "";
};

export function validarParte(f: FormData): { datos: DatosParte; errores: Errores } {
  const datos = {
    talla: linea(f, "talla"),
    dieta: linea(f, "dieta"),
    permisoDieta: f.get("permisoDieta") === "on",
    permisoCv: f.get("permisoCv") === "on",
  };
  const errores: Errores = {};
  if (!TALLAS.includes(datos.talla)) errores.talla = "Elige tu talla.";
  if (datos.dieta.length > 200) errores.dieta = "Resúmelo en 200 caracteres.";
  else if (datos.dieta && !datos.permisoDieta) errores.permisoDieta = "Necesitamos tu permiso para guardar este dato.";
  // Sin dato no hay nada que autorizar.
  if (!datos.dieta) datos.permisoDieta = false;
  return { datos, errores };
}

export function validarTodo(f: FormData): { datos: DatosTodo; errores: Errores } {
  const parte = validarParte(f);
  const texto = f.get("texto");
  const datos: DatosTodo = {
    ...parte.datos,
    nombre: linea(f, "nombre"),
    apellido1: linea(f, "apellido1"),
    apellido2: linea(f, "apellido2"),
    carrera: linea(f, "carrera"),
    curso: linea(f, "curso"),
    universidad: linea(f, "universidad"),
    texto: typeof texto === "string" ? texto.trim().replace(/\r\n/g, "\n") : "",
    github: usuario("github", linea(f, "github")),
    linkedin: usuario("linkedin", linea(f, "linkedin")),
  };
  const errores: Errores = {};
  const obligatorio = (k: keyof DatosTodo, max: number, falta: string) => {
    const v = String(datos[k]);
    if (!v) errores[k] = falta;
    else if (v.length > max) errores[k] = `Demasiado largo: ${max} caracteres como máximo.`;
  };
  obligatorio("nombre", 40, "Escribe tu nombre.");
  obligatorio("apellido1", 60, "Escribe tu primer apellido.");
  if (datos.apellido2.length > 60) errores.apellido2 = "Demasiado largo: 60 caracteres como máximo.";
  obligatorio("carrera", 120, "Escribe qué estudias.");
  if (!CURSOS.includes(datos.curso)) errores.curso = "Elige tu curso.";
  obligatorio("universidad", 120, "Escribe de qué universidad vienes.");
  obligatorio("texto", 500, "Cuéntanos algo, aunque sea una frase.");
  for (const red of ["github", "linkedin"] as const) if (linea(f, red) && !datos[red]) errores[red] = PERFIL[red].err;
  return { datos, errores: { ...errores, ...parte.errores } };
}

const empieza = (b: Uint8Array, firma: string, desde = 0) =>
  [...firma].every((c, i) => b[desde + i] === c.charCodeAt(0));

/** Tipo real por los primeros bytes: la extensión y el tipo que manda el navegador no son de fiar. */
export function tipoDe(b: Uint8Array) {
  if (empieza(b, "%PDF-")) return "application/pdf";
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (empieza(b, "\x89PNG\r\n\x1a\n")) return "image/png";
  if (empieza(b, "RIFF") && empieza(b, "WEBP", 8)) return "image/webp";
  return null;
}

export function errorDeCv(tamano: number, tipo: string | null) {
  if (tamano > CV_MAX) return "El PDF pesa más de 5 MB.";
  return tipo === "application/pdf" ? "" : "El currículum tiene que ser un PDF.";
}
export function errorDeFoto(tamano: number, tipo: string | null) {
  if (tamano > FOTO_MAX) return "La foto pesa más de 3 MB.";
  return tipo?.startsWith("image/") ? "" : "La foto tiene que ser JPG, PNG o WebP.";
}
