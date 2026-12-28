// Empresas, papeles y tracks (docs/modelo-datos.md). Lógica pura: tipos, validación y barajado.
// El acceso a D1 está en lib/empresas-db.ts.

// Dónde sale en la web una empresa sin track. Son valores de company_roles.role: «infra» es
// «Con la tecnología de» y «difusion», «Organizan y colaboran». El orden decide si hay varios.
export const PAPELES = ["jurado", "infra", "difusion"] as const;
export const ETAPAS = ["contactar", "contactada", "reunion", "negociando", "confirmada", "perdida"] as const;
export type Papel = (typeof PAPELES)[number];
export type Etapa = (typeof ETAPAS)[number];

// Lo que sale en la web: espera a «Publicar cambios».
export type EmpresaPublica = {
  id: number;
  nombre: string;
  web: string | null;
  corta: string;
  larga: string;
  isotipo: string | null;
  isologo: string | null;
  papel: Papel | null;
};
// Lo interno: se guarda solo.
export type EmpresaInterna = { etapa: Etapa };
export type Empresa = EmpresaPublica & EmpresaInterna;

// id < 0: track nuevo, todavía sin guardar.
export type Track = { id: number; empresaId: number | null; titulo: string; reto: string; premio: string };

// Para la landing.
export type TrackWeb = {
  empresa: { nombre: string; corta: string; isotipo: string | null; isologo: string | null } | null;
  titulo: string;
  reto: string;
};
export type LogoWeb = { nombre: string; isologo: string; web: string | null };
export type Web = { tracks: TrackWeb[]; cinta: LogoWeb[] } & Record<Papel, LogoWeb[]>;

// Clave de R2 que genera /api/admin/media.
export const CLAVE_MEDIA = /^logo-[0-9a-f-]{36}\.(png|webp|jpg|svg)$/;
const LOGO = new RegExp(`^/media/${CLAVE_MEDIA.source.slice(1, -1)}$|^/logos/empresas/[a-z0-9-]+\\.(svg|png|webp)$`);

const texto = (v: unknown, max: number, vacio = false) =>
  typeof v === "string" && v.length <= max && (vacio || v.trim().length > 0);
const opcional = (v: unknown, ok: (x: unknown) => boolean) => v === null || ok(v);
const https = (v: unknown) => {
  try {
    return typeof v === "string" && v.length <= 300 && new URL(v).protocol === "https:";
  } catch {
    return false;
  }
};
const logo = (v: unknown) => typeof v === "string" && LOGO.test(v);
const id = (v: unknown) => Number.isInteger(v) && (v as number) > 0;

export function validEmpresaPublica(v: unknown): v is EmpresaPublica {
  if (!v || typeof v !== "object") return false;
  const e = v as Record<string, unknown>;
  return (
    id(e.id) &&
    texto(e.nombre, 100) &&
    opcional(e.web, https) &&
    texto(e.corta, 60, true) &&
    texto(e.larga, 600, true) &&
    opcional(e.isotipo, logo) &&
    opcional(e.isologo, logo) &&
    opcional(e.papel, (p) => (PAPELES as readonly unknown[]).includes(p))
  );
}

export function validInterno(v: unknown): v is EmpresaInterna {
  if (!v || typeof v !== "object") return false;
  const e = v as Record<string, unknown>;
  return Object.keys(e).length === 1 && (ETAPAS as readonly unknown[]).includes(e.etapa);
}

export function validTrack(v: unknown): v is Track {
  if (!v || typeof v !== "object") return false;
  const t = v as Record<string, unknown>;
  return (
    Number.isInteger(t.id) &&
    t.id !== 0 &&
    (t.empresaId === null || id(t.empresaId)) &&
    texto(t.titulo, 120, true) &&
    texto(t.reto, 600, true) &&
    texto(t.premio, 200, true)
  );
}

// Publicar: todo lo público de una vez. `confirmadas` son los ids de empresas confirmadas en D1.
export function erroresPublicacion(
  empresas: unknown,
  tracks: unknown,
  confirmadas: Set<number>,
): string | null {
  if (!Array.isArray(empresas) || empresas.length > 200 || !empresas.every(validEmpresaPublica))
    return "Revisa las empresas: falta un nombre o una web no empieza por https://.";
  if (!Array.isArray(tracks) || tracks.length < 1 || tracks.length > 12 || !tracks.every(validTrack))
    return "Revisa los tracks.";
  const conEmpresa = tracks.map((t) => t.empresaId).filter((e): e is number => e !== null);
  if (new Set(conEmpresa).size !== conEmpresa.length) return "Una empresa no puede tener dos tracks.";
  if (conEmpresa.some((e) => !confirmadas.has(e)))
    return "Solo una empresa confirmada puede tener track: si no, la web anunciaría un patrocinador que aún no lo es.";
  return null;
}

// Lo que enseña la landing. Solo empresas confirmadas. La cinta lleva a todas las que participan, con
// track o con papel. Además, cada una sale donde se explica lo que hace: si tiene track, en su columna;
// si no, en el grupo de su papel. Los logos necesitan isologo.
export function paraWeb(empresas: Empresa[], tracks: Track[], azar?: () => number): Web {
  const visibles = new Map(empresas.filter((e) => e.etapa === "confirmada").map((e) => [e.id, e]));
  const conTrack = new Set(tracks.map((t) => t.empresaId));
  const logos = (pasa: (e: Empresa) => boolean) =>
    [...visibles.values()].flatMap((e): LogoWeb[] =>
      e.isologo && pasa(e) ? [{ nombre: e.nombre, isologo: e.isologo, web: e.web }] : [],
    );
  const grupo = (p: Papel) => logos((e) => !conTrack.has(e.id) && e.papel === p);
  return {
    // Primero los tracks con empresa (barajados); después los huecos, que salen como
    // «Empresa por anunciar». Sin título, el track sale como «Track por anunciar».
    tracks: barajar(tracks, azar)
      .map((t): TrackWeb => {
        const e = t.empresaId === null ? undefined : visibles.get(t.empresaId);
        return {
          empresa: e ? { nombre: e.nombre, corta: e.corta, isotipo: e.isotipo, isologo: e.isologo } : null,
          titulo: t.titulo,
          reto: t.reto,
        };
      })
      .sort((a, b) => Number(a.empresa === null) - Number(b.empresa === null)),
    cinta: barajar(logos((e) => conTrack.has(e.id) || e.papel !== null), azar),
    jurado: barajar(grupo("jurado"), azar),
    infra: barajar(grupo("infra"), azar),
    // Quien organiza no compite por el sitio: orden alfabético, el de la consulta.
    difusion: grupo("difusion"),
  };
}

// Orden al azar (Fisher–Yates): todas las empresas pagan lo mismo.
export function barajar<T>(lista: T[], azar: () => number = Math.random): T[] {
  const a = lista.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(azar() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
