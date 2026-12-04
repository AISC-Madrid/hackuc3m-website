// Contenido de la landing que todavía no se edita desde el admin: cifras, premio y fecha de inicio.
// Tracks, empresas (tablas de D1) y agenda (event_content.agenda) ya se editan allí. No se inventan datos.

export type Cifra = { n: number; mas?: boolean; unidad: string; miles?: boolean; texto: string };

export const cifras: Cifra[] = [
  {
    n: 300,
    unidad: "builders",
    texto:
      "Estudiantes que pasan dos días en el campus de Leganés, en equipos de 3 a 5.",
  },
  {
    n: 2,
    unidad: "días",
    texto:
      "XIX – XX · II · MMXXVII. Dos días seguidos para pasar de la idea a algo que funcione.",
  },
  {
    n: 6,
    unidad: "tracks",
    texto: "Seis empresas proponen un reto real cada una.",
  },
  {
    n: 3000,
    mas: true,
    unidad: "euros en premios",
    miles: true,
    texto:
      "Un gran premio en metálico para el mejor proyecto y un premio para cada track.",
  },
];

export const premio = {
  total: 1250,
  desglose: ["Premio global: 1.000€", "Premio de track: 250€"],
};

// Inicio del evento, para el contador del hero.
export const inicio = "2027-02-19T09:00:00+01:00";

// Punto de millar también con cuatro cifras («4.000»).
export const miles = (n: number) => String(n).replace(/\B(?=(\d{3})+$)/g, ".");
// Euros a la española de la web: con punto de millar y sin espacio («1.250€»).
export const euros = (n: number) => miles(n) + "€";
