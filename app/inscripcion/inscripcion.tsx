"use client";
/* eslint-disable @next/next/no-img-element */
// Inscripción (prototipo del canvas «Inscripcion»). Móvil primero: la tarjeta se queda arriba como una ventana
// que enseña la parte que se está rellenando; en ordenador cuelga a la derecha. Mientras se escribe, la
// acreditación se va escribiendo sola.
// Se envía a /api/inscripcion, que repite las comprobaciones (lib/inscripcion.ts y lib/alta.ts).
import Link from "next/link";
import { Component, type ChangeEvent, type FormEvent, type ReactNode } from "react";
import { CURSOS, CV_MAX, errorDeCv, TALLAS, UC3M, usuario, type Errores as ErroresApi } from "@/lib/inscripcion";
import Acreditacion from "./acreditacion";
import { Icono } from "./iconos";

const VACIO = { nombre: "", apellido1: "", apellido2: "", correo: "", carrera: "", curso: "", otra: false, universidad: "", texto: "", github: "", linkedin: "", talla: "", dieta: "", privacidad: false, conducta: false, permisoDieta: false, permisoCv: false };
type Datos = typeof VACIO;
type Clave = keyof Datos;
type Errores = Partial<Record<Clave | "foto" | "cv", string>>;
type Estado = {
  d: Datos;
  errs: Errores;
  n: number;
  paso: string;
  foto: "" | "github" | "archivo" | "iniciales";
  archivo: string;
  cv: string;
  gh: { u: string; foto: string; txt: string };
  fallo: string;
  correoFallo: boolean;
  fase: "" | "enviando" | "ok";
  fiesta: number;
  entera: boolean;
  ancho: number;
  alto: number;
};

// Perfil a partir de lo que se pegue o escriba: usuario, @usuario o enlace, aunque el dominio venga repetido.
const PERFIL = {
  github: { base: "github.com/", err: "Ese enlace no parece un perfil de GitHub." },
  linkedin: { base: "linkedin.com/in/", err: "Ese enlace no parece un perfil de LinkedIn." },
};
type Red = keyof typeof PERFIL;
const esRed = (k: string): k is Red => k in PERFIL;
const carga = (src: string) =>
  new Promise<string>((si, no) => {
    const i = new Image();
    i.referrerPolicy = "no-referrer";
    i.onload = () => si(src);
    i.onerror = no;
    i.src = src;
  });

const CARRERAS = ["Ingeniería Informática", "Ciencia e Ingeniería de Datos", "Matemática Aplicada y Computación", "Ingeniería Robótica", "Ingeniería en Tecnologías de Telecomunicación", "Ingeniería Telemática", "Ingeniería de Sonido e Imagen", "Ingeniería Electrónica Industrial y Automática", "Ingeniería en Tecnologías Industriales", "Ingeniería Mecánica", "Ingeniería Eléctrica", "Ingeniería Biomédica", "Ingeniería Aeroespacial", "Ingeniería Física", "Administración de Empresas", "Economía", "Derecho", "Periodismo", "Comunicación Audiovisual"];
// Un punto del globo por apartado: está hecho cuando no le falta nada obligatorio; el de la foto, con foto o iniciales.
const HITOS = ["nombre apellido1 correo", "carrera curso universidad", "texto github linkedin cv", "", "talla permisoDieta privacidad conducta"];

const quieto = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const Manecilla = () => <span className="ar gl manecilla" aria-hidden="true" />;

export default class Inscripcion extends Component<object, Estado> {
  state: Estado = { d: { ...VACIO }, errs: {}, n: 0, paso: "nombre", foto: "", archivo: "", cv: "", gh: { u: "", foto: "", txt: "" }, fallo: "", correoFallo: false, fase: "", fiesta: 0, entera: false, ancho: 1440, alto: 900 };
  raiz: HTMLDivElement | null = null;
  dlg: HTMLDialogElement | null = null;
  fin: HTMLHeadingElement | null = null;
  ro?: ResizeObserver;
  cuadro = 0;
  vuela = 0;
  tg?: ReturnType<typeof setTimeout>;
  cv: File | null = null;
  fotoSubida: Blob | null = null;
  meta = 0;
  sube?: number;
  manejan: Record<string, (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => void> = {};
  salen: Record<string, () => void> = {};

  refFin = (e: HTMLHeadingElement | null) => {
    if (e && !this.fin) e.focus({ preventScroll: true });
    this.fin = e;
  };

  componentDidMount() {
    this.ro = new ResizeObserver(this.medir);
    this.ro.observe(this.raiz!);
    window.addEventListener("resize", this.medir);
    document.addEventListener("scroll", this.alDesplazar, { passive: true });
    this.raiz!.addEventListener("focusin", this.alDesplazar);
    this.medir();
  }

  componentWillUnmount() {
    this.ro?.disconnect();
    window.removeEventListener("resize", this.medir);
    document.removeEventListener("scroll", this.alDesplazar);
    cancelAnimationFrame(this.cuadro);
    cancelAnimationFrame(this.vuela);
    clearTimeout(this.tg);
  }

  medir = () => {
    const w = this.raiz!.clientWidth, h = window.innerHeight;
    if (w !== this.state.ancho || h !== this.state.alto) this.setState({ ancho: w, alto: h });
    this.volar();
  };

  alDesplazar = () => {
    if (!this.cuadro)
      this.cuadro = requestAnimationFrame(() => {
        this.cuadro = 0;
        this.mirar();
        this.volar();
      });
  };

  // Apartado que se está rellenando: el del campo con el foco si se ve; si no, el que pasa bajo la ventana.
  mirar() {
    const secs = [...this.raiz!.querySelectorAll<HTMLElement>("[data-sec]")];
    if (!secs.length) return;
    const act = document.activeElement;
    let paso = secs[0].dataset.sec!;
    secs.forEach((s) => {
      if (s.getBoundingClientRect().top < 300) paso = s.dataset.sec!;
    });
    const con = act?.closest<HTMLElement>("[data-sec]");
    if (con && this.raiz!.contains(con)) {
      const y = act!.getBoundingClientRect().top;
      if (y > 0 && y < this.state.alto) paso = con.dataset.sec!;
    }
    if (paso !== this.state.paso) this.setState({ paso });
  }

  // Cuánto formulario se ha recorrido: 0 al empezar, 1 cuando se ve el final. El globo tiene peso y tarda un poco en llegar.
  volar() {
    const hoja = this.raiz!.querySelector<HTMLElement>(".hoja");
    if (!hoja) {
      this.sube = undefined;
      return;
    }
    const r = hoja.getBoundingClientRect(), ini = this.raiz!.clientWidth <= 820 ? 172 : 77, alto = window.innerHeight;
    this.meta = Math.max(0, Math.min(1, (ini - r.top) / Math.max(1, r.height - alto + ini)));
    // Cada punto va a la altura por la que pasa el globo al llegar a ese apartado.
    const hitos = this.raiz!.querySelectorAll<HTMLElement>(".hito");
    hoja.querySelectorAll("[data-sec]").forEach((s, i) => {
      if (hitos[i]) hitos[i].style.bottom = ((s.getBoundingClientRect().top - r.top) / r.height) * 100 + "%";
    });
    if (this.sube === undefined || quieto()) {
      this.sube = this.meta;
      this.pinta();
      return;
    }
    if (this.vuela) return;
    let antes = performance.now();
    const paso = (t: number) => {
      this.sube! += (this.meta - this.sube!) * (1 - Math.exp(-Math.min(50, Math.max(0, t - antes)) / 130));
      antes = t;
      const sigue = Math.abs(this.meta - this.sube!) > 0.0005;
      if (!sigue) this.sube = this.meta;
      this.pinta();
      this.vuela = sigue ? requestAnimationFrame(paso) : 0;
    };
    this.vuela = requestAnimationFrame(paso);
  }

  pinta() {
    const q = (c: string) => this.raiz!.querySelector<HTMLElement>(c), ruta = q(".ruta"), sube = this.sube ?? 0;
    if (ruta) {
      q(".globo")!.style.transform = `translateY(${-sube * ruta.clientHeight}px)`;
      q(".soga")!.style.transform = `scaleY(${sube})`;
    }
    // La barra no pesa: va con el dedo.
    this.raiz!.querySelectorAll<HTMLElement>(".avance").forEach((b) => {
      b.style.transform = `scaleX(${this.meta})`;
    });
  }

  on(k: Clave) {
    return (this.manejan[k] ||= (e) => {
      const t = e.target;
      let v: string | boolean = t instanceof HTMLInputElement && t.type === "checkbox" ? t.checked : t.value;
      const pegado = /^insertFromPaste|^insertFromDrop/.test((e.nativeEvent as InputEvent).inputType || "");
      if (esRed(k) && typeof v === "string" && pegado && usuario(k, v)) v = PERFIL[k].base + usuario(k, v);
      this.setState((s) => ({ d: { ...s.d, [k]: v }, errs: { ...s.errs, [k]: "" } }));
      if (k === "github") {
        clearTimeout(this.tg);
        this.tg = setTimeout(() => this.buscar(usuario("github", String(v))), pegado ? 0 : 600);
      }
    });
  }

  // Al salir del campo, el perfil queda escrito siempre igual: github.com/usuario.
  fuera(k: Red) {
    return (this.salen[k] ||= () =>
      this.setState((s) => {
        const v = s.d[k].trim(), u = usuario(k, v);
        return { d: { ...s.d, [k]: u ? PERFIL[k].base + u : v }, errs: { ...s.errs, [k]: v && !u ? PERFIL[k].err : "" }, n: s.n + (v && !u ? 1 : 0) };
      }));
  }

  // Foto de GitHub. Mientras se busca se queda la que hubiera: solo cambia cuando se sabe si la nueva existe.
  buscar(u: string) {
    if (u === this.state.gh.u) return;
    this.setState((s) => ({ gh: { u, foto: u ? s.gh.foto : "", txt: u ? "Buscando…" : "" } }));
    if (!u) return;
    const pon = (foto: string, txt: string) => {
      if (this.state.gh.u === u) this.setState({ gh: { u, foto, txt } });
    };
    // github.com dice si el usuario existe; el servidor de avatares es el que deja usar la imagen en el lienzo 3D.
    carga(`https://github.com/${u}.png?size=40`)
      .then(() => carga(`https://avatars.githubusercontent.com/${u}?s=460`))
      .then((src) => pon(src, "@" + u), () => pon("", "No encontramos a @" + u));
  }

  falta(d: Datos) {
    const e: Errores = {};
    if (!d.nombre.trim()) e.nombre = "Escribe tu nombre.";
    if (!d.apellido1.trim()) e.apellido1 = "Escribe tu primer apellido.";
    if (!d.correo.trim()) e.correo = "Escribe tu correo.";
    else if (!/^\S+@\S+\.\S{2,}$/.test(d.correo.trim())) e.correo = "Revisa el correo: parece que falta algo.";
    if (!d.carrera.trim()) e.carrera = "Escribe qué estudias.";
    if (!d.curso) e.curso = "Elige tu curso.";
    if (d.otra && !d.universidad.trim()) e.universidad = "Escribe de qué universidad vienes.";
    if (!d.texto.trim()) e.texto = "Cuéntanos algo, aunque sea una frase.";
    if (d.github.trim() && !usuario("github", d.github)) e.github = PERFIL.github.err;
    if (d.linkedin.trim() && !usuario("linkedin", d.linkedin)) e.linkedin = PERFIL.linkedin.err;
    if (!this.state.cv) e.cv = "Adjunta tu currículum en PDF.";
    if (!d.talla) e.talla = "Elige tu talla.";
    if (d.dieta.trim() && !d.permisoDieta) e.permisoDieta = "Necesitamos tu permiso para guardar este dato.";
    if (!d.privacidad) e.privacidad = "Marca la casilla de privacidad para seguir.";
    if (!d.conducta) e.conducta = "Acepta el código de conducta para seguir.";
    return e;
  }

  enviar = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (this.state.fase) return;
    const form = e.currentTarget, { d } = this.state;
    if (this.senalar(form, this.falta(d))) return;
    this.setState({ fase: "enviando" });
    const f = new FormData();
    for (const [k, v] of Object.entries(d)) if (v) f.set(k, v === true ? "on" : v);
    f.set("universidad", d.otra ? d.universidad : UC3M);
    f.set("website", (form.elements.namedItem("website") as HTMLInputElement).value);
    f.set("cv", this.cv!);
    const foto = this.fotoElegida();
    f.set("foto", foto);
    if (foto === "archivo") f.set("archivo", this.fotoSubida!, "foto.jpg");
    let r: { errores?: ErroresApi; error?: string; correo?: boolean } = {}, ok = false;
    try {
      const res = await fetch("/api/inscripcion", { method: "POST", body: f });
      ok = res.ok;
      r = await res.json();
    } catch {
      ok = false;
    }
    if (!ok) {
      this.setState({ fase: "", fallo: r.errores ? "" : r.error || "No hemos podido enviar tu solicitud. Revisa la conexión y vuelve a intentarlo." });
      if (r.errores) this.senalar(form, r.errores as Errores);
      return;
    }
    this.setState({ fase: "ok", paso: "nombre", correoFallo: !r.correo }, () => {
      window.scrollTo(0, 0);
      setTimeout(() => this.setState((s) => ({ fiesta: s.fiesta + 1 })), 120);
    });
  };

  // Marca los errores y lleva al primero en el orden de la página. Devuelve si había alguno.
  senalar(form: HTMLFormElement, errs: Errores) {
    this.setState((s) => ({ errs, n: s.n + 1, fallo: "" }));
    const c = [...form.querySelectorAll<HTMLElement>("[name]")].find((x) => errs[x.getAttribute("name") as keyof Errores]);
    c?.focus({ preventScroll: true });
    c?.scrollIntoView({ block: "center", behavior: quieto() ? "auto" : "smooth" });
    return Object.keys(errs).length > 0;
  }

  fotoElegida() {
    const { foto, archivo, gh } = this.state;
    if (foto === "iniciales") return "iniciales";
    if (foto === "archivo" && archivo) return "archivo";
    return gh.foto ? "github" : "iniciales";
  }

  empezar = () => {
    const c = this.raiz!.querySelector<HTMLElement>("[name=nombre]");
    if (!c) return;
    c.focus({ preventScroll: true });
    const y = this.raiz!.querySelector(".portada")!.getBoundingClientRect().bottom;
    window.scrollTo({ top: window.scrollY + y, behavior: quieto() ? "auto" : "smooth" });
  };

  // Se reduce aquí: una foto de móvil pesa más del límite, y de paso pierde la ubicación que lleva dentro.
  elegirFoto = async (e: ChangeEvent<HTMLInputElement>) => {
    const a = e.target.files?.[0];
    e.target.value = "";
    if (!a) return;
    try {
      const img = await createImageBitmap(a), k = Math.min(1, 1200 / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * k);
      c.height = Math.round(img.height * k);
      const x = c.getContext("2d")!;
      // Un PNG con transparencia saldría negro en JPG.
      x.fillStyle = getComputedStyle(this.raiz!).getPropertyValue("--cream");
      x.fillRect(0, 0, c.width, c.height);
      x.drawImage(img, 0, 0, c.width, c.height);
      this.fotoSubida = await new Promise<Blob>((si, no) => c.toBlob((b) => (b ? si(b) : no(new Error("foto"))), "image/jpeg", 0.88));
      this.setState((s) => ({ archivo: c.toDataURL("image/jpeg", 0.88), foto: "archivo", errs: { ...s.errs, foto: "" } }));
    } catch {
      this.setState((s) => ({ errs: { ...s.errs, foto: "No podemos abrir esa imagen. Prueba con un JPG o un PNG." }, n: s.n + 1 }));
    }
  };

  elegirGh = () => {
    if (this.state.gh.foto) {
      this.setState((s) => ({ foto: "github", errs: { ...s.errs, foto: "" } }));
      return;
    }
    const c = this.raiz!.querySelector<HTMLElement>("[name=github]")!;
    c.focus({ preventScroll: true });
    c.scrollIntoView({ block: "center", behavior: quieto() ? "auto" : "smooth" });
  };

  elegirIni = () => this.setState((s) => ({ foto: s.foto === "iniciales" ? "" : "iniciales" }));

  elegirCv = (e: ChangeEvent<HTMLInputElement>) => {
    const a = e.target.files?.[0];
    e.target.value = "";
    if (!a) return;
    const mal = a.size > CV_MAX || /\.pdf$/i.test(a.name) ? errorDeCv(a.size, "application/pdf") : errorDeCv(a.size, null);
    if (!mal) this.cv = a;
    this.setState((s) => ({ cv: mal ? s.cv : a.name, errs: { ...s.errs, cv: mal }, n: s.n + 1 }));
  };

  quitarCv = () => {
    this.cv = null;
    this.setState({ cv: "" });
  };
  abrir = () => this.setState({ entera: true }, () => this.dlg && !this.dlg.open && this.dlg.showModal());
  cerrar = () => this.dlg?.close();
  cerrada = () => this.setState({ entera: false });

  render() {
    const s = this.state, d = s.d, movil = s.ancho <= 820;
    const err = (k: keyof Errores) => s.errs[k] || "";
    const cls = (k: keyof Errores, extra = "") => ["campo", extra, err(k) && `mal ${s.n % 2 ? "e1" : "e2"}`].filter(Boolean).join(" ");
    const ape = d.apellido1.trim().replace(/\s+/g, " ");
    const ini = ((d.nombre.trim()[0] || "") + ((ape.match(/(?:^|[\s'’-])(\p{Lu})/u) || [])[1] || ape[0] || "")).toUpperCase();
    const gh = s.gh.foto;
    const foto = s.foto === "iniciales" ? "" : s.foto === "archivo" && s.archivo ? s.archivo : gh;
    const usaGh = !!gh && foto === gh;
    const nErr = Object.keys(s.errs).filter((k) => s.errs[k as keyof Errores]).length;
    const ev = Math.min(1, s.ancho / 420), modo = s.paso === "nombre" ? "nombre" : s.paso === "foto" ? "foto" : "tira";
    const falta = this.falta(d);
    const hitos = HITOS.map((h) => (h ? !h.split(" ").some((k) => falta[k as keyof Errores]) : !!foto || s.foto === "iniciales"));
    const tarjeta = { nombre: d.nombre.trim(), apellido: ape, foto, iniciales: ini };
    const rellenando = s.fase !== "ok";

    // Campo de una línea: icono y etiqueta delante, error debajo.
    const linea = (k: Clave, etiqueta: ReactNode, input: object, pista?: string) => (
      <div className={cls(k)}>
        <label className="field sac">
          {etiqueta}
          <input
            name={k}
            value={String(d[k])}
            onChange={this.on(k)}
            onBlur={esRed(k) ? this.fuera(k) : undefined}
            aria-invalid={!!err(k)}
            aria-describedby={`e-${k}${pista ? ` p-${k}` : ""}`}
            {...input}
          />
        </label>
        <p className="err-msg" id={`e-${k}`}>{err(k)}</p>
        {pista && <p className="pista" id={`p-${k}`}>{pista}</p>}
      </div>
    );
    const lab = (n: Parameters<typeof Icono>[0]["n"], txt: string) => (
      <span className="lab">
        <Icono n={n} />
        {txt}
      </span>
    );
    const ops = (k: "curso" | "talla", lista: string[], n: Parameters<typeof Icono>[0]["n"], txt: string) => (
      <div className={cls(k)}>
        <fieldset className="grupo sac">
          <legend className="lab">
            <Icono n={n} />
            {txt}
          </legend>
          <div className="ops">
            {lista.map((v) => (
              <label key={v} className="op">
                <input type="radio" name={k} value={v} checked={d[k] === v} onChange={this.on(k)} />
                <span>{v}</span>
              </label>
            ))}
          </div>
        </fieldset>
        <p className="err-msg">{err(k)}</p>
      </div>
    );
    const casilla = (k: "privacidad" | "conducta" | "permisoDieta" | "permisoCv", contenido: ReactNode) => (
      <div className={cls(k)}>
        <label className="chk sac">
          <input type="checkbox" name={k} checked={d[k]} onChange={this.on(k)} />
          <span className="caja" aria-hidden="true" />
          <span>{contenido}</span>
        </label>
        <p className="err-msg">{err(k)}</p>
      </div>
    );

    return (
      <div className="pagina ins" ref={(e) => { this.raiz = e; }}>
        <a className="salto" href="#formulario">
          Saltar al formulario
        </a>
        <header className="top fija">
          <div className="wrap topin">
            <Link href="/" className="marca" aria-label="HackUC3M, inicio">
              <img src="/hackuc3m-mark.webp" alt="" width={46} height={46} />
              <span className="mini" aria-hidden="true">
                HackUC3M<span>’27</span>
              </span>
            </Link>
            <div className="topder">
              <Link href="/" className="enl">
                <span className="lnk">Volver a la web</span>
              </Link>
            </div>
          </div>
          <i className="avance" />
        </header>

        <div className="cuerpo">
          <div className="ins-m">
            {rellenando && (
              <>
                <section className="portada" style={{ minHeight: s.alto - 78 }}>
                  <div className="hueco-carta">
                    {movil && <Acreditacion {...tarjeta} escala={Math.max(0.4, Math.min(0.72, (s.alto - 474) / 594, (s.ancho * 0.72) / 420))} juega cinta />}
                  </div>
                  <div>
                    <h1>
                      <span>Inscríbete</span>
                    </h1>
                    <p className="p">Rellena el formulario y tu acreditación se irá escribiendo sola.</p>
                  </div>
                  <button type="button" className="btn b1" onClick={this.empezar}>
                    Empezar <Manecilla />
                  </button>
                </section>
                <div className={`vent ${modo}`}>
                  <div className="vent-in">
                    <div className="vent-c" style={{ transform: `translate(-50%,${-Math.round({ nombre: 74, tira: 151, foto: 364 }[modo] * ev)}px)` }}>
                      {movil && <Acreditacion {...tarjeta} escala={ev} />}
                    </div>
                    <button type="button" className="ver" onClick={this.abrir} aria-label="Ver la acreditación entera">
                      <span aria-hidden="true">Ver entera</span>
                    </button>
                  </div>
                  <div className="filo">
                    <i className="avance" />
                  </div>
                </div>
              </>
            )}
          </div>

          <div className="mesa">
            <div>
              {rellenando && (
                <>
                  <div className="vuelo" aria-hidden="true">
                    <div className="vuelo-in" style={{ height: s.alto }}>
                      <div className="ruta">
                        <i className="soga" />
                        {hitos.map((h, i) => (
                          <span key={i} className={h ? "hito si" : "hito"} />
                        ))}
                        <img className="globo" src="/grabados/vinetas/globo.webp" alt="" width={28} height={41} />
                      </div>
                    </div>
                  </div>
                  <form className="hoja" id="formulario" noValidate onSubmit={this.enviar}>
                    <div className="intro-g">
                      <h1>
                        <span>Inscríbete</span>
                      </h1>
                      <p className="p">Rellena el formulario y tu acreditación se irá escribiendo sola.</p>
                    </div>

                    <section className="sec" data-sec="nombre">
                      <h2 className="tit">
                        <span>I</span>Quién eres
                      </h2>
                      <div className="campos alin">
                        {linea("nombre", lab("nombre", "Nombre"), { type: "text", autoComplete: "given-name", autoCapitalize: "words", maxLength: 40, placeholder: "María Isidra" })}
                        {linea("apellido1", lab("apellido1", "Primer apellido"), { type: "text", autoComplete: "family-name", autoCapitalize: "words", maxLength: 60, placeholder: "de Guzmán" }, "Sale en la acreditación tal como lo escribas.")}
                        {linea("apellido2", lab("apellido2", "Segundo apellido"), { type: "text", autoComplete: "off", autoCapitalize: "words", maxLength: 60, placeholder: "(opcional)" })}
                        {linea("correo", lab("correo", "Correo"), { type: "email", autoComplete: "email", maxLength: 254, placeholder: "tu@correo.es" })}
                      </div>
                    </section>

                    <section className="sec" data-sec="estudios">
                      <h2 className="tit">
                        <span>II</span>Qué estudias
                      </h2>
                      <div className="campos">
                        <div>
                          {linea("carrera", lab("carrera", "Carrera"), { type: "text", list: d.otra ? undefined : "carreras-uc3m", autoComplete: "off", maxLength: 120, placeholder: "Ingeniería Informática" })}
                          <datalist id="carreras-uc3m">
                            {CARRERAS.map((c) => (
                              <option key={c} value={c} />
                            ))}
                          </datalist>
                        </div>
                        {ops("curso", CURSOS, "curso", "Curso")}
                        <div>
                          <label className="chk">
                            <input type="checkbox" name="otra" checked={d.otra} onChange={this.on("otra")} />
                            <span className="caja" aria-hidden="true" />
                            <span>Vengo de otra universidad</span>
                          </label>
                          {d.otra && (
                            <div style={{ marginTop: 14 }}>
                              {linea("universidad", lab("universidad", "Universidad"), { type: "text", autoComplete: "organization", maxLength: 120, placeholder: "Universidad Politécnica de Madrid" })}
                            </div>
                          )}
                        </div>
                      </div>
                    </section>

                    <section className="sec" data-sec="sobre">
                      <h2 className="tit">
                        <span>III</span>Sobre ti
                      </h2>
                      <div className="campos">
                        <div className={cls("texto")}>
                          <div className="field largo sac">
                            <div className="cab-c">
                              <label className="lab" htmlFor="texto">
                                <Icono n="texto" />
                                Cuéntanos algo de ti
                              </label>
                              <span className={d.texto.length >= 480 ? "cuenta lleno" : "cuenta"} aria-hidden="true">
                                {d.texto.length} / 500
                              </span>
                            </div>
                            <textarea id="texto" name="texto" maxLength={500} rows={5} placeholder="Qué te gusta construir, qué te trae por aquí, lo que quieras." value={d.texto} onChange={this.on("texto")} aria-invalid={!!err("texto")} aria-describedby="e-texto" />
                          </div>
                          <p className="err-msg" id="e-texto">{err("texto")}</p>
                        </div>
                        {linea("github", <span className="lab" title="GitHub"><Icono n="github" cls="ico logo" /></span>, { type: "text", inputMode: "url", autoCapitalize: "none", autoCorrect: "off", spellCheck: false, autoComplete: "off", maxLength: 200, "aria-label": "GitHub, usuario o enlace, opcional", placeholder: "Tu GitHub, usuario o enlace" })}
                        {linea("linkedin", <span className="lab" title="LinkedIn"><Icono n="linkedin" cls="ico logo" /></span>, { type: "text", inputMode: "url", autoCapitalize: "none", autoCorrect: "off", spellCheck: false, autoComplete: "off", maxLength: 200, "aria-label": "LinkedIn, usuario o enlace, opcional", placeholder: "Tu LinkedIn, usuario o enlace" })}
                        <div className={cls("cv")}>
                          <p className="lab" style={{ margin: "0 0 10px" }}>
                            <Icono n="cv" />
                            Currículum
                          </p>
                          <div className="fila-a sac">
                            <label className="adj">
                              <input type="file" name="cv" accept="application/pdf,.pdf" onChange={this.elegirCv} aria-describedby="e-cv" />
                              <span className="btn b2">{s.cv ? "Cambiar PDF" : "Adjuntar PDF"}</span>
                            </label>
                            {s.cv ? (
                              <>
                                <span className="nombre-a aparece">{s.cv}</span>
                                <button type="button" className="lbtn" onClick={this.quitarCv}>
                                  <span>Quitar</span>
                                </button>
                              </>
                            ) : (
                              <span className="pista" style={{ margin: 0 }}>
                                PDF, hasta 5 MB
                              </span>
                            )}
                          </div>
                          <p className="err-msg" id="e-cv">{err("cv")}</p>
                        </div>
                      </div>
                    </section>

                    <section className="sec" data-sec="foto">
                      <h2 className="tit">
                        <span>IV</span>Tu foto
                      </h2>
                      <div className={cls("foto")}>
                        <div className="fops sac" role="radiogroup" aria-label="De dónde sale tu foto">
                          <label className={usaGh ? "fop si" : "fop"}>
                            <input type="radio" name="foto" checked={usaGh} onClick={this.elegirGh} onChange={this.elegirGh} />
                            <span className="fop-in">
                              <span className={s.gh.txt === "Buscando…" ? "mini-f busca" : "mini-f"}>{gh ? <img key={gh} src={gh} alt="" /> : <Icono n="github" cls="ico gr" />}</span>
                              <span>
                                <b>La de GitHub</b>
                                <small>{s.gh.txt || "Escribe antes tu usuario"}</small>
                              </span>
                            </span>
                          </label>
                          <label className={s.foto === "archivo" ? "fop si" : "fop"}>
                            <input type="file" name="archivo" accept="image/*" onChange={this.elegirFoto} />
                            <span className="fop-in">
                              <span className="mini-f">{s.archivo ? <img key={s.archivo.length} src={s.archivo} alt="" /> : <Icono n="camara" cls="ico gr" />}</span>
                              <span>
                                <b>{s.archivo ? "Cambiar la foto" : "Subir una foto"}</b>
                                <small>{s.archivo ? "La que has subido" : "JPG, PNG o WebP"}</small>
                              </span>
                            </span>
                          </label>
                        </div>
                        <p className="err-msg">{err("foto")}</p>
                        <button type="button" className="lbtn" onClick={this.elegirIni} aria-pressed={s.foto === "iniciales"}>
                          <span>{s.foto === "iniciales" ? "Mejor con foto" : "Prefiero mis iniciales"}</span>
                        </button>
                        <p className="pista">Una persona de la organización revisa cada foto. Si no vale, ponemos la de GitHub y, si no hay, tus iniciales.</p>
                      </div>
                    </section>

                    <section className="sec" data-sec="evento">
                      <h2 className="tit">
                        <span>V</span>El evento
                      </h2>
                      <div className="campos">
                        {ops("talla", TALLAS, "talla", "Talla de camiseta")}
                        <div className="campo">
                          <label className="field">
                            {lab("dieta", "Dieta o alergias")}
                            <input type="text" name="dieta" autoComplete="off" maxLength={200} placeholder="opcional" value={d.dieta} onChange={this.on("dieta")} />
                          </label>
                          {d.dieta.trim() && <div className="aparece">{casilla("permisoDieta", "La organización puede usar este dato para la comida del evento.")}</div>}
                        </div>
                        <div>
                          {casilla("privacidad", <>He leído la <a className="lnk" href="/privacidad">política de privacidad</a></>)}
                          {casilla("conducta", <>Acepto el <a className="lnk" href="/codigo-de-conducta">código de conducta</a></>)}
                          {casilla("permisoCv", "La empresa del track que elija puede ver mi perfil y mi currículum cuando ya haya ganador. Es opcional y no afecta a mi plaza.")}
                        </div>
                      </div>
                      <div className="trampa" aria-hidden="true">
                        <label>
                          Deja este campo vacío
                          <input name="website" tabIndex={-1} autoComplete="off" />
                        </label>
                      </div>
                      <div className="enviar">
                        <p className="err-msg" role="alert">
                          {s.fallo ? s.fallo : nErr ? (nErr === 1 ? "Falta una cosa por revisar." : `Faltan ${nErr} cosas por revisar.`) : ""}
                        </p>
                        <button type="submit" className="btn b1" disabled={s.fase === "enviando"}>
                          {s.fase === "enviando" ? "Enviando…" : "Enviar solicitud"} <Manecilla />
                        </button>
                      </div>
                    </section>
                  </form>
                </>
              )}

              {!rellenando && (
                <section className="fin">
                  <div className="fin-carta">{movil && <Acreditacion {...tarjeta} escala={Math.max(0.4, Math.min(0.52, (s.ancho * 0.6) / 420))} juega cinta fiesta={s.fiesta} />}</div>
                  <i className="laurel" aria-hidden="true" />
                  <h2 tabIndex={-1} ref={this.refFin}>
                    Gracias, {tarjeta.nombre}.
                  </h2>
                  <p className="p">
                    {s.correoFallo ? (
                      <>Tu solicitud está guardada, pero no hemos podido escribirte a <strong>{d.correo.trim()}</strong>.</>
                    ) : (
                      <>Te hemos escrito a <strong>{d.correo.trim()}</strong>. Desde ese correo puedes ver tu solicitud y corregirla hasta que la revisemos.</>
                    )}
                  </p>
                  <div className="sello-r">Recibida</div>
                  <div className="otra">
                    <Link href="/" className="lnk">
                      Volver a la web
                    </Link>
                  </div>
                </section>
              )}
            </div>

            <aside className="grande" style={{ height: movil ? 0 : s.alto - 77 }} aria-label="Tu acreditación">
              <div className="trama" />
              <div className="cuelga">
                {!movil && <Acreditacion {...tarjeta} escala={Math.max(0.5, Math.min(1, (s.alto - 294) / 594, (Math.max(440, s.ancho * 0.46) - 60) / 420))} juega libre cinta fiesta={s.fiesta} />}
              </div>
            </aside>
          </div>
        </div>

        <dialog className="entera" ref={(e) => { this.dlg = e; }} onClose={this.cerrada} aria-label="Tu acreditación">
          {s.entera && (
            <div className="sitio">
              <Acreditacion {...tarjeta} escala={Math.max(0.4, Math.min(1, (s.alto - 220) / 594, (s.ancho - 44) / 420))} juega libre cinta />
            </div>
          )}
          <div className="pie-e">
            <button type="button" className="btn b1" onClick={this.cerrar}>
              Seguir
            </button>
          </div>
        </dialog>
      </div>
    );
  }
}
