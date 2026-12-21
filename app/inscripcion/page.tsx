import type { Metadata } from "next";
import { Cinzel_Decorative, DM_Serif_Display, Libre_Baskerville } from "next/font/google";
import { notFound } from "next/navigation";
import { inscripcionAbierta } from "@/lib/inscripcion-abierta";
import Pie from "../pie";
import Inscripcion from "./inscripcion";
import "./inscripcion.css";

// Letras de la acreditación aprobada (AcreditacionesV2): solo se cargan en esta página.
const dmSerif = DM_Serif_Display({ variable: "--font-dm-serif", subsets: ["latin"], weight: "400" });
const baskerville = Libre_Baskerville({ variable: "--font-baskerville", subsets: ["latin"], weight: "700", style: "italic" });
const cinzelDeco = Cinzel_Decorative({ variable: "--font-cinzel-deco", subsets: ["latin"], weight: "700" });

// Con la inscripción cerrada la página no existe (INSCRIPCION_ABIERTA en wrangler.jsonc). noindex hasta que se abra.
export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Inscríbete · HackUC3M ’27", robots: { index: false } };

export default async function Page() {
  if (!(await inscripcionAbierta())) notFound();
  return (
    <div className={[dmSerif, baskerville, cinzelDeco].map((f) => f.variable).join(" ")}>
      <Inscripcion />
      <Pie />
    </div>
  );
}
