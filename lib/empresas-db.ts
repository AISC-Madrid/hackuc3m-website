import { bindings } from "./cloudflare";
import { PAPELES, paraWeb, type Empresa, type EmpresaInterna, type EmpresaPublica, type Etapa, type Papel, type Track, type Web } from "./empresas";

type FilaEmpresa = {
  id: number; name: string; url: string | null; short_desc: string; long_desc: string;
  isotipo: string | null; isologo: string | null; etapa: Etapa;
};
type FilaTrack = { id: number; company_id: number | null; title: string; challenge: string; prize: string };

export async function leerTodo(): Promise<{ empresas: Empresa[]; tracks: Track[] }> {
  const { DB } = await bindings();
  const [e, r, t] = await DB.batch([
    DB.prepare("SELECT id, name, url, short_desc, long_desc, isotipo, isologo, etapa FROM companies ORDER BY name COLLATE NOCASE"),
    DB.prepare("SELECT company_id, role FROM company_roles"),
    DB.prepare("SELECT id, company_id, title, challenge, prize FROM tracks ORDER BY id"),
  ]);
  const papeles = r.results as { company_id: number; role: string }[];
  const papelDe = (id: number): Papel | null => PAPELES.find((p) => papeles.some((f) => f.company_id === id && f.role === p)) ?? null;
  return {
    empresas: (e.results as FilaEmpresa[]).map((f) => ({
      id: f.id, nombre: f.name, web: f.url, corta: f.short_desc, larga: f.long_desc,
      isotipo: f.isotipo, isologo: f.isologo, papel: papelDe(f.id),
      etapa: f.etapa,
    })),
    tracks: (t.results as FilaTrack[]).map((f) => ({
      id: f.id, empresaId: f.company_id, titulo: f.title, reto: f.challenge, premio: f.prize,
    })),
  };
}

// Landing: se calcula en cada render de la portada (worker.ts la cachea 60 s).
export async function leerWeb(): Promise<Web> {
  const { empresas, tracks } = await leerTodo();
  return paraWeb(empresas, tracks);
}

export async function confirmadas(): Promise<Set<number>> {
  const { DB } = await bindings();
  const r = await DB.prepare("SELECT id FROM companies WHERE etapa = 'confirmada'").all<{ id: number }>();
  return new Set(r.results.map((f) => f.id));
}

export async function crearEmpresa(etapa: Etapa): Promise<number> {
  const { DB } = await bindings();
  const f = await DB.prepare("INSERT INTO companies (name, etapa) VALUES ('', ?) RETURNING id").bind(etapa).first<{ id: number }>();
  return f!.id;
}

export async function borrarEmpresa(id: number) {
  const { DB } = await bindings();
  await DB.prepare("DELETE FROM companies WHERE id = ?").bind(id).run();
}

// Lo interno se guarda en el momento, sin pasar por «Publicar».
export async function guardarInterno(id: number, { etapa }: EmpresaInterna) {
  const { DB } = await bindings();
  const q = [DB.prepare("UPDATE companies SET etapa = ? WHERE id = ?").bind(etapa, id)];
  // Una empresa que deja de estar confirmada pierde su track: la web no puede anunciarla.
  if (etapa !== "confirmada") q.push(DB.prepare("UPDATE tracks SET company_id = NULL WHERE company_id = ?").bind(id));
  await DB.batch(q);
}

// Publicar: actualiza lo público de todas las empresas y deja los tracks como llegan (crea, cambia y borra).
export async function publicar(empresas: EmpresaPublica[], tracks: Track[]) {
  const { DB } = await bindings();
  const ids = tracks.filter((t) => t.id > 0).map((t) => t.id);
  const q: D1PreparedStatement[] = [
    // Primero se sueltan las empresas de los tracks, para no chocar con el UNIQUE al intercambiarlas.
    DB.prepare("UPDATE tracks SET company_id = NULL"),
    ids.length
      ? DB.prepare(`DELETE FROM tracks WHERE id NOT IN (${ids.map(() => "?").join(",")})`).bind(...ids)
      : DB.prepare("DELETE FROM tracks"),
    ...empresas.map((e) =>
      DB.prepare(
        "UPDATE companies SET name = ?, url = ?, short_desc = ?, long_desc = ?, isotipo = ?, isologo = ? WHERE id = ?",
      ).bind(e.nombre.trim(), e.web, e.corta.trim(), e.larga.trim(), e.isotipo, e.isologo, e.id),
    ),
    // Solo se tocan los papeles que usa la web; cualquier otro que haya en la tabla se conserva.
    DB.prepare(`DELETE FROM company_roles WHERE role IN (${PAPELES.map(() => "?").join(",")})`).bind(...PAPELES),
    ...empresas.flatMap((e) =>
      e.papel ? [DB.prepare("INSERT INTO company_roles (company_id, role) SELECT id, ? FROM companies WHERE id = ?").bind(e.papel, e.id)] : [],
    ),
    ...tracks.map((t) =>
      t.id > 0
        ? DB.prepare("UPDATE tracks SET company_id = ?, title = ?, challenge = ?, prize = ? WHERE id = ?").bind(t.empresaId, t.titulo.trim(), t.reto.trim(), t.premio.trim(), t.id)
        : DB.prepare("INSERT INTO tracks (company_id, title, challenge, prize) VALUES (?, ?, ?, ?)").bind(t.empresaId, t.titulo.trim(), t.reto.trim(), t.premio.trim()),
    ),
  ];
  await DB.batch(q);
}
