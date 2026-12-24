/* eslint-disable @next/next/no-img-element */
// Pie compartido (CompPie del canvas): lo usan la landing y las páginas de documento.
// Una banda baja: organizadores y redes arriba; enlaces abajo, bajo las redes.

// Para sumar un organizador basta otra línea; en móvil, el tercero baja a una segunda fila.
const organizadores = [
  { nombre: "AI Student Collective Madrid", href: "https://aiscmadrid.com", src: "/logos/aisc-lockup.png", ancho: 189, alto: 48 },
  { nombre: "Universidad Carlos III de Madrid", href: "https://www.uc3m.es", src: "/logos/uc3m.png", ancho: 162, alto: 48 },
  { nombre: "The Exponential Association", href: "https://www.goexponential.org", src: "/logos/exponential.svg", ancho: 223, alto: 48 },
];

const redes = [
  { nombre: "Instagram", href: "https://www.instagram.com/hackuc3m/", icono: "/logos/redes/instagram.svg" },
  { nombre: "LinkedIn", href: "https://www.linkedin.com/company/hackuc3m/", icono: "/logos/redes/linkedin.svg" },
  { nombre: "X", href: "https://x.com/hackuc3m", icono: "/logos/redes/x.svg" },
];

export default function Pie() {
  return (
    <footer className="pie">
      <span className="pie-verj" aria-hidden="true" />
      <span className="pie-filig" aria-hidden="true" />
      <div className="wrap pie-in">
        <div className="pie-fila">
          <div className="pie-org">
            <p className="lab">Organizan</p>
            <ul className="pie-logos">
              {organizadores.map((o) => (
                <li key={o.href}>
                  <a href={o.href}>
                    <img src={o.src} alt={o.nombre} width={o.ancho} height={o.alto} loading="lazy" />
                  </a>
                </li>
              ))}
            </ul>
          </div>
          <div className="pie-redes">
            {redes.map((r) => (
              <a key={r.nombre} href={r.href} className="red" aria-label={`${r.nombre} de HackUC3M`}>
                <i className="gl" style={{ ["--src" as string]: `url(${r.icono})` }} />
              </a>
            ))}
          </div>
        </div>
        <div className="pie-fila">
          <nav className="pie-enlaces" aria-label="Contacto y textos legales">
            <a className="lnk" href="mailto:aisc.asoc@uc3m.es">
              aisc.asoc@uc3m.es
            </a>
            <a className="lnk" href="/privacidad">
              Privacidad
            </a>
            <a className="lnk" href="/codigo-de-conducta">
              Código de conducta
            </a>
          </nav>
        </div>
      </div>
    </footer>
  );
}
