"use client";
/* eslint-disable @next/next/no-img-element */
import { useState } from "react";
import { ETAPAS, PAPELES, type Empresa, type EmpresaInterna, type EmpresaPublica, type Papel, type Track } from "@/lib/empresas";

// Botón de icono para acciones repetidas en filas (mover, eliminar). El nombre va en aria-label y title.
const TRAZOS = {
  subir: "M5 12.5 10 7.5l5 5",
  bajar: "M5 7.5 10 12.5l5-5",
  eliminar: "M4 6h12M8 6V4h4v2M6 6l.8 10h6.4L14 6M8.7 9v4.5M11.3 9v4.5",
};
export function Ico({ tipo, label, ...b }: { tipo: keyof typeof TRAZOS; label: string } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type="button" className={`adm-ico${tipo === "eliminar" ? " peligro" : ""}`} aria-label={label} title={label} {...b}>
      <svg viewBox="0 0 20 20" aria-hidden="true">
        <path d={TRAZOS[tipo]} />
      </svg>
    </button>
  );
}

export const NOMBRE_ETAPA: Record<string, string> = {
  contactar: "Por contactar", contactada: "Contactada", reunion: "Reunión",
  negociando: "Negociando", confirmada: "Confirmada", perdida: "Perdida",
};
// Dónde sale en la web: nombre en el panel y texto que acompaña al logo.
const PAPEL: Record<Papel, [string, string]> = {
  jurado: ["Jurado", "Sale en la cinta de logos y junto al gran premio, en «En el jurado»."],
  infra: ["Tecnología", "Sale en la cinta de logos y antes de «¿Tu empresa quiere un track?», en «Con la tecnología de»."],
  difusion: ["Organiza o colabora", "Sale en la cinta de logos y antes de «¿Tu empresa quiere un track?», en «Organizan y colaboran»."],
};
const tieneTrack = (e: Empresa, tracks: Track[]) => tracks.some((t) => t.empresaId === e.id);
// El track manda: una empresa con track no sale además en otro grupo (paraWeb, en lib/empresas.ts).
export const participa = (e: Empresa, tracks: Track[]) => (tieneTrack(e, tracks) ? "Track" : e.papel && PAPEL[e.papel][0]);
const enWeb = (e: Empresa, tracks: Track[]) => e.etapa === "confirmada" && (tieneTrack(e, tracks) || (!!e.papel && !!e.isologo));

type Filtro = "todas" | "confirmadas" | "track" | Papel;

type Props = {
  empresas: Empresa[];
  tracks: Track[];
  sel: number | null;
  elegir: (id: number) => void;
  cambiar: (id: number, c: Partial<EmpresaPublica>) => void;
  cambiarInterno: (id: number, c: EmpresaInterna) => void;
  crear: () => void;
  borrar: (id: number) => Promise<void>;
  irAlTrack: (empresaId: number) => void;
  guardado: string;
  avisar: (m: string) => void;
};

export default function Empresas(p: Props) {
  const [filtro, setFiltro] = useState<Filtro>("todas");
  const conPapel = (k: Papel) => (e: Empresa) => !tieneTrack(e, p.tracks) && e.papel === k;
  const pasa: Record<Filtro, (e: Empresa) => boolean> = {
    todas: () => true,
    confirmadas: (e) => e.etapa === "confirmada",
    track: (e) => tieneTrack(e, p.tracks),
    jurado: conPapel("jurado"),
    infra: conPapel("infra"),
    difusion: conPapel("difusion"),
  };
  const filtros: [Filtro, string][] = [["todas", "Todas"], ["confirmadas", "Confirmadas"], ["track", "Con track"], ...PAPELES.map((x) => [x, PAPEL[x][0]] as [Filtro, string])];
  const lista = p.empresas.filter(pasa[filtro]);
  const e = p.empresas.find((x) => x.id === p.sel);

  return (
    <div className="adm-zona">
      <div className="adm-barra">
        <div className="adm-seg" role="group" aria-label="Filtrar empresas">
          {filtros.map(([id, nombre]) => (
            <button key={id} type="button" aria-pressed={filtro === id} onClick={() => setFiltro(id)}>
              {nombre} <small>{p.empresas.filter(pasa[id]).length}</small>
            </button>
          ))}
        </div>
        <button type="button" className="btn b2 peq" onClick={p.crear}>
          Añadir empresa
        </button>
      </div>
      <div className="adm-ms">
        <section aria-label="Empresas">
          <ol className="adm-orden">
            {lista.map((x) => {
              const visible = enWeb(x, p.tracks);
              const datos = [NOMBRE_ETAPA[x.etapa], participa(x, p.tracks)].filter(Boolean);
              return (
                <li key={x.id}>
                  <button type="button" className="adm-fila" aria-pressed={x.id === p.sel} onClick={() => p.elegir(x.id)}>
                    <i className="adm-fil" />
                    <span className="lg">
                      {x.isotipo ? <img src={x.isotipo} alt="" /> : <span className="adm-ini" aria-hidden="true">{iniciales(x.nombre)}</span>}
                    </span>
                    <span className="q">
                      <b className={x.nombre ? "" : "vacio"}>{x.nombre || "Empresa sin nombre"}</b>
                      <span className="lab">{datos.join(" · ")}</span>
                    </span>
                    <span className={visible ? "adm-punto" : "adm-punto hueco"} aria-hidden="true" />
                    <span className="sr">{visible ? "Sale en la web" : "No sale en la web"}</span>
                  </button>
                </li>
              );
            })}
          </ol>
          {lista.length === 0 && (
            <div className="adm-hueco">
              <img src="/grabados/agenda/lira.webp" alt="" />
              <span className="adm-ayuda">Ninguna empresa con ese filtro.</span>
            </div>
          )}
          <p className="adm-ayuda" style={{ marginTop: 14 }}>
            Punto lleno: sale en la web. Hueco: guardada, pero oculta.
          </p>
        </section>
        {e ? <Ficha key={e.id} e={e} {...p} /> : <p className="adm-ayuda">Elige una empresa o añade una.</p>}
      </div>
    </div>
  );
}

function iniciales(n: string) {
  return (
    n
      .replace(/[^\p{L} ]/gu, "")
      .trim()
      .split(/\s+/)
      .map((w) => w[0] ?? "")
      .join("")
      .slice(0, 2)
      .toUpperCase() || "·"
  );
}

function Ficha({ e, tracks, cambiar, cambiarInterno, borrar, irAlTrack, guardado, avisar }: Props & { e: Empresa }) {
  const [borrando, setBorrando] = useState(false);
  const [subiendo, setSubiendo] = useState<string | null>(null);
  const set = (c: Partial<EmpresaPublica>) => cambiar(e.id, c);
  const track = tracks.find((t) => t.empresaId === e.id);

  async function subir(tipo: "isotipo" | "isologo", f: File) {
    setSubiendo(tipo);
    try {
      const r = await fetch("/api/admin/media", { method: "POST", headers: { "Content-Type": f.type }, body: f });
      const d = (await r.json()) as { url?: string; error?: string };
      if (!r.ok || !d.url) throw new Error(d.error);
      set({ [tipo]: d.url });
      avisar("");
    } catch (err) {
      avisar(err instanceof Error && err.message ? err.message : "No se ha podido subir el logo.");
    } finally {
      setSubiendo(null);
    }
  }

  const logo = (tipo: "isotipo" | "isologo", nombre: string, uso: string) => {
    const url = e[tipo];
    return (
      <div className="adm-logo">
        <div className="adm-logo-v">
          {url ? (
            <img src={url} alt="" />
          ) : (
            <span className="adm-ayuda">Falta el {nombre.toLowerCase()}</span>
          )}
        </div>
        <p>
          {nombre}
          <span className="adm-ayuda" style={{ display: "block" }}>
            {uso}
          </span>
        </p>
        <div className="adm-acc">
          <label className="btn b2 peq adm-subir">
            {subiendo === tipo ? "Subiendo…" : url ? `Cambiar ${nombre.toLowerCase()}` : `Subir ${nombre.toLowerCase()}`}
            <input
              type="file"
              accept="image/svg+xml,image/png,image/webp,image/jpeg"
              aria-label={`Subir ${nombre.toLowerCase()}`}
              disabled={subiendo !== null}
              onChange={(ev) => {
                const f = ev.target.files?.[0];
                if (f) subir(tipo, f);
                ev.target.value = "";
              }}
            />
          </label>
          {url && (
            <Ico tipo="eliminar" label={`Quitar ${nombre.toLowerCase()}`} onClick={() => set({ [tipo]: null })} />
          )}
        </div>
      </div>
    );
  };

  return (
    <section className="adm-ficha" aria-label="Ficha de la empresa">
      <div>
        <div className="adm-bh">
          <h2>{e.nombre || "Empresa nueva"}</h2>
          <p className="lab">{NOMBRE_ETAPA[e.etapa]}</p>
        </div>
        <div className="adm-form">
          <div className="adm-campo">
            <label htmlFor="e-nom">
              <span className="lab">Nombre *</span>
            </label>
            <span className="adm-fld">
              <input id="e-nom" value={e.nombre} maxLength={100} placeholder="Como quiere que aparezca" onChange={(ev) => set({ nombre: ev.target.value })} />
            </span>
          </div>
          <div className="adm-campo">
            <label htmlFor="e-web">
              <span className="lab">Web</span>
              <span className="adm-ayuda">opcional</span>
            </label>
            <span className="adm-fld">
              <input id="e-web" type="url" value={e.web ?? ""} placeholder="https://empresa.com" onChange={(ev) => set({ web: ev.target.value.trim() || null })} />
            </span>
          </div>
          <div className="adm-campo ancho">
            <label htmlFor="e-corta">
              <span className="lab">Descripción corta</span>
              <span className="adm-ayuda">{e.corta.length} / 60 · no sale en la web</span>
            </label>
            <span className="adm-fld">
              <input id="e-corta" value={e.corta} maxLength={60} placeholder="A qué se dedica, en tres o cuatro palabras" onChange={(ev) => set({ corta: ev.target.value })} />
            </span>
          </div>
          <div className="adm-campo ancho">
            <label htmlFor="e-larga">
              <span className="lab">Descripción larga</span>
              <span className="adm-ayuda">{e.larga.length} / 600 · opcional, para la ficha pública</span>
            </label>
            <span className="adm-fld">
              <textarea id="e-larga" value={e.larga} maxLength={600} placeholder="Qué hace y por qué viene al hackathon" onChange={(ev) => set({ larga: ev.target.value })} />
            </span>
          </div>
        </div>
      </div>

      <div>
        <div className="adm-bh">
          <h2>Logos</h2>
          <p className="lab">1 MB como máximo</p>
        </div>
        <div className="adm-logos">
          {logo("isotipo", "Isotipo", "El símbolo solo. Va en el cuadro del track, con sus colores.")}
          {logo("isologo", "Isologo", "Símbolo y nombre juntos. Es el logo que sale en la web, y va en acreditaciones, documentos y correos.")}
        </div>
      </div>

      <div>
        <div className="adm-bh">
          <h2>
            Captación<small>se guarda sola</small>
          </h2>
          <p className="adm-estado" role="status">
            {guardado && <span className="adm-punto" />}
            {guardado}
          </p>
        </div>
        <div className="adm-form">
          <div className="adm-campo">
            <label htmlFor="e-etapa">
              <span className="lab">Estado</span>
              <span className="adm-ayuda">solo las confirmadas pueden tener track</span>
            </label>
            <span className="adm-fld">
              <select id="e-etapa" value={e.etapa} onChange={(ev) => cambiarInterno(e.id, { etapa: ev.target.value as Empresa["etapa"] })}>
                {ETAPAS.map((x) => (
                  <option key={x} value={x}>
                    {NOMBRE_ETAPA[x]}
                  </option>
                ))}
              </select>
              <span className="flecha" aria-hidden="true">
                ▾
              </span>
            </span>
          </div>
          <div className="adm-papel lismauve adm-campo ancho" role="note">
            <span className="lab" style={{ color: "var(--plum-deep)" }}>
              Pendiente de Álvaro
            </span>
            <p>Importe, contacto, responsable, próximo paso, notas y documentos llegan cuando se conecte la herramienta de partnerships.</p>
          </div>
        </div>
      </div>

      <div>
        <div className="adm-bh">
          <h2>En la web</h2>
          <p className="lab">Espera a «Publicar cambios»</p>
        </div>
        <div className="adm-tiene">
          <p>
            Track
            <span className="adm-ayuda" style={{ display: "block" }}>
              {track ? `Tiene un track${track.titulo ? `: ${track.titulo}` : " · reto sin escribir"}` : "No tiene track. Se asigna desde Tracks."}
            </span>
          </p>
          <button type="button" className="lnk" onClick={() => irAlTrack(e.id)}>
            {track ? "Ir al track" : "Asignar un track"}
          </button>
        </div>
        <div className="adm-form" style={{ marginTop: 20 }}>
          <div className="adm-campo ancho">
            <label htmlFor="e-papel">
              <span className="lab">Sale en la web como</span>
            </label>
            <span className="adm-fld">
              <select
                id="e-papel"
                value={track ? "track" : (e.papel ?? "")}
                disabled={!!track}
                aria-describedby="e-papel-ayuda"
                onChange={(ev) => set({ papel: (ev.target.value || null) as Papel | null })}
              >
                {track && <option value="track">Track</option>}
                <option value="">No sale</option>
                {PAPELES.map((k) => (
                  <option key={k} value={k}>
                    {PAPEL[k][0]}
                  </option>
                ))}
              </select>
              <span className="flecha" aria-hidden="true">
                ▾
              </span>
            </span>
            <span className="adm-ayuda" id="e-papel-ayuda">
              {track ? "Sale en su track y en la cinta de logos. No hay que marcar nada más." : e.papel ? PAPEL[e.papel][1] : "Elige un sitio para que salga su logo."}
              {(track || e.papel) && !e.isologo && " Falta el isologo: sin él, el logo no sale."}
              {!track && e.papel && e.etapa !== "confirmada" && " Solo salen las empresas confirmadas."}
            </span>
          </div>
        </div>
      </div>

      <div>
        <div className="adm-bh">
          <h2>Personas</h2>
          <p className="lab">Más adelante</p>
        </div>
        <p className="adm-ayuda">
          Cada empresa tendrá su gente (mentoras, jurado o sin papel). De ahí saldrán las acreditaciones, el jurado de cada track y el check-in. Modelo en docs/modelo-datos.md.
        </p>
      </div>

      {borrando ? (
        <div className="adm-confirmar" role="alertdialog" aria-label="Eliminar empresa">
          <span className="lab" style={{ color: "var(--plum-deep)" }}>
            ¿Eliminar {e.nombre || "esta empresa"}?
          </span>
          <p>Deja de salir en la web y su track queda sin empresa. No se puede deshacer. Si ya ha habido conversaciones, mejor márcala como perdida.</p>
          <div className="adm-acc">
            <button
              type="button"
              className="btn b1 peq"
              onClick={() => {
                setBorrando(false);
                cambiarInterno(e.id, { etapa: "perdida" });
              }}
            >
              Marcar como perdida <span className="ar gl manecilla" aria-hidden="true" />
            </button>
            <button type="button" className="btn b2 peq" onClick={() => borrar(e.id).catch((err) => avisar(err.message))}>
              Eliminar de todos modos
            </button>
            <button type="button" className="lnk" onClick={() => setBorrando(false)}>
              Cancelar
            </button>
          </div>
        </div>
      ) : (
        <div className="adm-pie">
          <button type="button" className="lnk" onClick={() => setBorrando(true)}>
            Eliminar empresa
          </button>
          <span className="adm-ayuda">Lo público se guarda con «Publicar cambios»; el estado se guarda solo.</span>
        </div>
      )}
    </section>
  );
}
