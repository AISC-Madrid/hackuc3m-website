import type { Metadata } from "next";
import {
  Brygada_1918,
  Cinzel,
  Corinthia,
  Ibarra_Real_Nova,
} from "next/font/google";
import Desplazamiento from "./desplazamiento";
import "./globals.css";

// next/font sirve las fuentes desde el propio dominio: no se llama a Google en tiempo de ejecución.
// Sin cursiva: la landing no la usa (ver app/cursiva.ts).
const ibarra = Ibarra_Real_Nova({
  variable: "--font-ibarra",
  subsets: ["latin"],
  style: "normal",
});
const brygada = Brygada_1918({
  variable: "--font-brygada",
  subsets: ["latin"],
  style: ["normal", "italic"],
});
const cinzel = Cinzel({
  variable: "--font-cinzel",
  subsets: ["latin"],
  weight: ["600", "700"],
});
const corinthia = Corinthia({
  variable: "--font-corinthia",
  subsets: ["latin"],
  weight: "400",
  preload: false,
});

const titulo = "HackUC3M ’27 · Hackathon en la Universidad Carlos III de Madrid";
const descripcion =
  "19 y 20 de febrero de 2027 · EPS, Campus de Leganés. Dos días para resolver en equipo retos reales de la industria.";

// La imagen al compartir es app/opengraph-image.png; metadataBase hace absoluta su URL.
export const metadata: Metadata = {
  metadataBase: new URL("https://hackuc3m.com"),
  title: titulo,
  description: descripcion,
  openGraph: {
    title: titulo,
    description: descripcion,
    siteName: "HackUC3M",
    locale: "es_ES",
    type: "website",
  },
  twitter: { card: "summary_large_image" },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="es"
      className={[ibarra, brygada, cinzel, corinthia]
        .map((f) => f.variable)
        .join(" ")}
    >
      <body>
        {children}
        <Desplazamiento />
      </body>
    </html>
  );
}
