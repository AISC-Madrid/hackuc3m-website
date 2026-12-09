// Enlaces de procedencia (?ref=). Una sola regla para la landing, el panel y POST /api/waitlist.
const REGLA = /^[a-z0-9][a-z0-9_-]{0,63}$/i;

export const esEtiqueta = (s: string) => REGLA.test(s);

// La etiqueta que se guarda: en minúsculas, o null si no cumple la regla.
export const etiquetaValida = (s: unknown) => {
  const t = typeof s === "string" ? s.trim() : "";
  return esEtiqueta(t) ? t.toLowerCase() : null;
};

// «Cartel biblioteca EPS» → «cartel-biblioteca-eps».
export const proponerEtiqueta = (nombre: string) =>
  nombre
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, "-")
    .replace(/-{2,}/g, "-")
    .replace(/^[-_]+|-+$/g, "")
    .slice(0, 64)
    .replace(/-+$/, "");

// Siempre el dominio de producción, también en local.
export const enlaceDeProcedencia = (etiqueta: string) =>
  `https://hackuc3m.com/?ref=${encodeURIComponent(etiqueta)}#inscripcion`;
