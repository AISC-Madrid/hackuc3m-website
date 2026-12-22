import fuente from "@/contenido/privacidad.md";
import PaginaDocumento, { leer } from "../documento/documento";

export const metadata = { title: "Privacidad · HackUC3M ’27" };

export default function Page() {
  return <PaginaDocumento doc={leer(fuente, "privacidad")} />;
}
