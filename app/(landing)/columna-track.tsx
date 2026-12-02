import type { CSSProperties } from "react";
import type { TrackWeb } from "@/lib/empresas";

// La lista de tracks. La usan la landing y la vista previa del panel, así que las dos se ven
// igual por construcción.
// - Track con empresa: isologo, numeral y logo. Sin título todavía, «Track por anunciar».
// - Track sin empresa: «Empresa por anunciar», una interrogación en el cuadro del logo,
//   «Track por anunciar» y «Muy pronto.».

// Columnas que ocupa la lista: el carril de escritorio calcula con ellas cuánto se desplaza.
export function columnasTracks(tracks: TrackWeb[]) {
  return tracks.length;
}

export default function ListaTracks({ tracks }: { tracks: TrackWeb[] }) {
  // Primero los que tienen empresa; los que faltan por anunciar, detrás (lib/empresas-db.ts ya los ordena así).
  const orden = [...tracks].sort((a, b) => Number(a.empresa === null) - Number(b.empresa === null));
  return (
    <ol className="retos" style={{ "--n": tracks.length } as CSSProperties}>
      {orden.map((t, i) =>
        t.empresa ? <Columna key={i} n={i + 1} track={t} /> : <PorAnunciar key={i} n={i + 1} />,
      )}
    </ol>
  );
}

function numeral(n: number) {
  return `${String(n).padStart(2, "0")}.`;
}

function Columna({ n, track }: { n: number; track: TrackWeb }) {
  const { empresa, titulo, reto } = track;
  if (!empresa) return null;
  return (
    <li>
      {empresa.isologo ? (
        <img className="marca" src={empresa.isologo} alt={empresa.nombre} />
      ) : (
        <span className="emp">{empresa.nombre}</span>
      )}
      <div className="cab" aria-hidden="true">
        <span className="nn">{numeral(n)}</span>
        <span className="logo">{empresa.isotipo && <img src={empresa.isotipo} alt="" />}</span>
      </div>
      <h3 className="t">{titulo || "Track por anunciar"}</h3>
      <p className="s">{reto || (titulo ? "Publicaremos el reto antes de abrir las inscripciones." : `El reto de ${empresa.nombre}, muy pronto.`)}</p>
    </li>
  );
}

function PorAnunciar({ n }: { n: number }) {
  return (
    <li>
      <span className="emp">Empresa por anunciar</span>
      <div className="cab" aria-hidden="true">
        <span className="nn">{numeral(n)}</span>
        <span className="logo">
          <img src="/grabados/signos/interrogacion.svg" alt="" />
        </span>
      </div>
      <h3 className="t">Track por anunciar</h3>
      <p className="s">Muy pronto.</p>
    </li>
  );
}
