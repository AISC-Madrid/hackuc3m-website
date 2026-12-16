import fuente from "@/contenido/codigo-de-conducta.md";
import PaginaDocumento, { leer } from "../documento/documento";

export const metadata = { title: "Código de conducta · HackUC3M ’27" };

export default function Page() {
  return <PaginaDocumento doc={leer(fuente, "codigo-de-conducta")} />;
}
