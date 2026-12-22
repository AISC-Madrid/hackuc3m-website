import { Ibarra_Real_Nova } from "next/font/google";

// Ibarra en cursiva solo la usan las páginas de documento y el editor. La raíz carga Ibarra sin
// cursiva, así la landing no la precarga; aquí se vuelve a declarar con la misma variable y,
// puesta en la raíz de esas páginas, la sustituye solo dentro de ellas.
export const ibarraConCursiva = Ibarra_Real_Nova({
  variable: "--font-ibarra",
  subsets: ["latin"],
  style: ["normal", "italic"],
});
