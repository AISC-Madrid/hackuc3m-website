// Pie compartido (CompPie del canvas): lo usan la landing y las páginas de documento.
// Una banda baja: enlaces a la izquierda y redes a la derecha. Quien organiza sale en la portada (franja de apoyos).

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
        <div className="pie-redes">
          {redes.map((r) => (
            <a key={r.nombre} href={r.href} className="red" aria-label={`${r.nombre} de HackUC3M`}>
              <i className="gl" style={{ ["--src" as string]: `url(${r.icono})` }} />
            </a>
          ))}
        </div>
      </div>
    </footer>
  );
}
