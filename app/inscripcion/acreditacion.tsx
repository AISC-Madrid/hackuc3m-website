"use client";
/* eslint-disable @next/next/no-img-element */
// Acreditación del builder, tal como está aprobada en AcreditacionesV2 (A6, 420 × 594 px, 4 px/mm), con cuerpo y peso.
// Con WebGL se cuelga en 3D (colgante3d.js, Three.js): cinta con física, herraje de acero y cartulina mate.
// Sin WebGL, o mientras carga, queda esta versión en CSS, que además recibe el puntero y el teclado.
// El fondo es la plancha ORIGINAL de Saulnier: la versión reescalada con IA es solo para imprenta.
import { Component, type KeyboardEvent, type PointerEvent } from "react";

type Props = {
  nombre: string;
  apellido: string;
  foto: string;
  iniciales: string;
  escala: number;
  juega?: boolean;
  libre?: boolean;
  cinta?: boolean;
  fiesta?: number;
};
type Ejes = { ry: number; rx: number; rz: number; y: number };
type Arrastre = { id: number; x: number; y: number; dx?: number; pts: [number, number][] };
type Escena = {
  mide(w: number, h: number, x: number, y: number, s: number): void;
  pose(p: Ejes): void;
  datos(d: object): Promise<void>;
  entra(alto: number, alChocar: (golpe: number) => void): void;
  fuera(): void;
};

const ARTE = {
  madrid: "/grabados/laminas/madrid-saulnier.webp",
  cinta: "/inscripcion/cinta.webp",
  fibra: "/inscripcion/fibra.webp",
  marco: "/grabados/vinetas/cartela.webp",
  vineta: "/grabados/vinetas/libros.webp",
  qr: "/inscripcion/qr.png",
};
const CERO: Ejes = { ry: 0, rx: 0, rz: 0, y: 0 };
const CANTOS = [-2, -1, 0, 1, 2];

// La escena (Three.js, unos 150 KB comprimidos) se pide una vez, cuando ya hay una tarjeta colgada a la vista.
let escena3d: Promise<(o: object) => Promise<Escena>> | undefined;
const cargaEscena = () => (escena3d ||= import("./colgante3d.js").then((m) => m.creaColgante as unknown as (o: object) => Promise<Escena>));

export default class Acreditacion extends Component<Props, { tres: "" | "si" | "no"; fuentes: boolean }> {
  state = { tres: "" as "" | "si" | "no", fuentes: false };
  // Muelle amortiguado: posición y velocidad de cada eje (ry y rx inclinan, rz balancea del lanyard, y es el tirón).
  p: Ejes = { ...CERO };
  v: Ejes = { ...CERO };
  meta: Ejes = { ...CERO };
  cara = 0; // múltiplos de 180: par, anverso; impar, reverso
  vivo = true;
  raf = 0;
  t = 0;
  drag: Arrastre | null = null;
  pedida = false;
  hecha = "";
  escrito = "";
  tres?: Escena;
  ro?: ResizeObserver;
  quieto?: MediaQueryList;
  medidas: Record<string, number> = {};
  ctx?: CanvasRenderingContext2D;
  fam = { nm: "'DM Serif Display'", ap: "'Libre Baskerville'" };
  colgante: HTMLDivElement | null = null;
  sombra: HTMLDivElement | null = null;
  carta: HTMLDivElement | null = null;
  lienzo: HTMLCanvasElement | null = null;
  raiz: HTMLDivElement | null = null;

  // El lienzo ocupa todo el recuadro que recorta a la tarjeta, para que ni la cinta ni la sombra se corten.
  mide3d() {
    const c = this.lienzo, caja = c?.parentElement;
    if (!c || !caja) return;
    let marco = caja.parentElement;
    while (marco && marco !== document.body && getComputedStyle(marco).overflowY === "visible") marco = marco.parentElement;
    const a = caja.getBoundingClientRect(), b = (marco || document.body).getBoundingClientRect(), z = a.width / caja.offsetWidth || 1;
    const w = Math.round(b.width / z), h = Math.round(b.height / z), x = (a.left - b.left) / z, y = (a.top - b.top) / z, s = this.props.escala || 1;
    if (!a.width || !h) return;
    if (!this.pedida) {
      this.pedida = true;
      this.monta3d();
    }
    const k = [w, h, x, y, s].join();
    if (!this.tres || k === this.hecha) return;
    this.hecha = k;
    c.style.cssText = `left:${-x}px;top:${-y}px;width:${w}px;height:${h}px`;
    this.tres.mide(w, h, x + 210 * s, y + 27 * s, s);
  }

  monta3d() {
    const c = this.lienzo!;
    cargaEscena()
      .then((crea) => crea({ canvas: c, estilo: getComputedStyle(c), art: ARTE, quieto: () => !!this.quieto?.matches }))
      .then((t) => {
        if (!this.vivo) return t.fuera();
        this.tres = t;
        c.addEventListener("webglcontextlost", () => this.vivo && this.setState({ tres: "no" }));
        return t.datos(this.datos3d()).then(() => {
          t.pose(this.p);
          this.mide3d();
          if (!this.quieto?.matches) {
            this.p = { ry: -24, rx: 7, rz: 3.5, y: 0 };
            t.pose(this.p);
          }
          // Cae torcida; el tirón de la cinta al tensarse es lo que la pone a balancear.
          t.entra((c.offsetHeight / (this.props.escala || 1)) * 1.02, (golpe) => {
            this.v.rx -= golpe * 0.035;
            this.v.ry += golpe * 0.03;
            this.v.rz -= golpe * 0.006;
            this.arranca();
          });
          this.setState({ tres: "si" });
        });
      })
      .catch(() => this.vivo && this.setState({ tres: "no" })); // sin WebGL, la versión plana
    setTimeout(() => this.vivo && !this.state.tres && this.setState({ tres: "no" }), 5000);
  }

  datos3d() {
    const v = this.valores();
    return { nm: v.nm, ap: v.ap, nmPx: v.nmPx, apPx: v.apPx, hayNm: !!this.props.nombre, hayAp: !!this.props.apellido, ini: this.props.iniciales || "", foto: v.foto };
  }

  componentDidMount() {
    this.quieto = window.matchMedia("(prefers-reduced-motion: reduce)");
    const e = getComputedStyle(this.raiz!);
    this.fam = { nm: e.getPropertyValue("--f-nombre").trim() || this.fam.nm, ap: e.getPropertyValue("--f-apellido").trim() || this.fam.ap };
    if (this.props.cinta && this.lienzo) {
      this.ro = new ResizeObserver(() => this.mide3d());
      this.ro.observe(this.lienzo.parentElement!);
      this.ro.observe(this.lienzo.parentElement!.parentElement!.parentElement!);
    }
    this.pinta();
    document.fonts
      ?.ready.then(() => Promise.all([`80px ${this.fam.nm}`, `italic 700 24px ${this.fam.ap}`].map((f) => document.fonts.load(f))))
      .then(() => {
        this.medidas = {};
        if (this.vivo) this.setState({ fuentes: true });
      }, () => {});
  }

  componentWillUnmount() {
    this.vivo = false;
    this.ro?.disconnect();
    this.tres?.fuera();
    cancelAnimationFrame(this.raf);
  }

  componentDidUpdate(antes: Props) {
    const a = this.props;
    if (this.tres) {
      const k = JSON.stringify(this.datos3d());
      if (k !== this.escrito) {
        this.escrito = k;
        this.tres.datos(this.datos3d());
      }
      this.mide3d();
    }
    if (a.fiesta !== antes.fiesta) {
      if (this.cara % 360) this.cara -= 180;
      this.cara += 360;
      this.v.rx = -160;
      this.arranca();
    }
    // Si se está viendo el reverso y cambia algo del anverso, la tarjeta se da la vuelta para enseñarlo.
    if (this.cara % 360 && (a.nombre !== antes.nombre || a.apellido !== antes.apellido || a.foto !== antes.foto)) this.gira(1);
  }

  gira(dir: number) {
    this.cara += 180 * dir;
    this.arranca();
  }

  arranca() {
    if (this.quieto?.matches && !this.drag) {
      this.p = { ry: this.cara, rx: 0, rz: 0, y: 0 };
      this.v = { ...CERO };
      this.pinta();
      return;
    }
    if (this.raf) return;
    this.t = performance.now();
    const paso = (now: number) => {
      const dt = Math.max(0, Math.min(0.04, (now - this.t) / 1000)), n = Math.max(1, Math.ceil(dt / 0.008)), h = dt / n;
      let viva = !!this.drag;
      this.t = now;
      for (const k of Object.keys(this.p) as (keyof Ejes)[]) {
        const rig = this.drag ? 420 : k === "ry" ? 95 : 70, amo = this.drag ? 34 : k === "rz" ? 5.5 : 11;
        const fin = this.meta[k] + (k === "ry" ? this.cara : 0);
        for (let i = 0; i < n; i++) {
          this.v[k] += (rig * (fin - this.p[k]) - amo * this.v[k]) * h;
          this.p[k] += this.v[k] * h;
        }
        if (Math.abs(this.v[k]) > 0.05 || Math.abs(fin - this.p[k]) > 0.02) viva = true;
        else {
          this.p[k] = fin;
          this.v[k] = 0;
        }
      }
      this.pinta();
      this.raf = viva ? requestAnimationFrame(paso) : 0;
    };
    this.raf = requestAnimationFrame(paso);
  }

  pinta() {
    if (!this.carta) return;
    this.tres?.pose(this.p);
    const p = this.p, rel = ((((p.ry + 90) % 180) + 180) % 180) - 90; // inclinación de la cara que se ve, −90…90
    this.carta.style.transform = `perspective(1500px) rotateX(${p.rx}deg) rotateY(${p.ry}deg)`;
    if (this.tres) return; // debajo del lienzo solo hace falta la zona que se agarra
    this.colgante!.style.transform = `translateY(${p.y}px) rotateZ(${p.rz}deg)`;
    const canto = Math.max(0.12, Math.cos((rel * Math.PI) / 180));
    this.sombra!.style.transform = `translate(${-rel * 0.45}px,${14 + p.rx * 0.8}px) scaleX(${canto})`;
    this.carta.querySelectorAll<HTMLElement>(".luz").forEach((l, i) => {
      l.style.transform = `translate(${(i ? -1 : 1) * (rel * 3.4) - 70}px,${-p.rx * 7 - 190}px)`;
      l.style.opacity = String(0.16 + Math.min(0.6, Math.abs(rel) / 45 + Math.abs(p.rx) / 35));
    });
    this.carta.querySelectorAll<HTMLElement>(".penumbra").forEach((l) => {
      l.style.opacity = String(Math.min(0.34, Math.max(0, rel * 0.006 + p.rx * -0.005 + Math.abs(rel) * 0.0022)));
    });
  }

  coger = (e: PointerEvent<HTMLDivElement>) => {
    if (!this.props.juega || this.drag || !e.isPrimary || e.button) return;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {}
    this.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, pts: [[e.timeStamp, e.clientX]] };
    this.arranca();
  };

  mover = (e: PointerEvent<HTMLDivElement>) => {
    const d = this.drag, s = this.props.escala || 1;
    const roce = (v: number, tope: number) => tope * (1 - Math.exp(-Math.abs(v) / tope)) * Math.sign(v); // cuanto más se tira, menos cede
    if (!d) {
      if (!this.props.juega || e.pointerType !== "mouse") return;
      const b = e.currentTarget.parentElement!.parentElement!.getBoundingClientRect();
      const ux = (e.clientX - b.left) / b.width - 0.5, uy = (e.clientY - b.top) / b.height - 0.5;
      this.meta = { ry: ux * 16, rx: -uy * 12, rz: 0, y: 0 };
      this.arranca();
      return;
    }
    if (e.pointerId !== d.id) return;
    const dx = (e.clientX - d.x) / s, dy = (e.clientY - d.y) / s;
    d.pts.push([e.timeStamp, e.clientX]);
    while (d.pts.length > 2 && e.timeStamp - d.pts[0][0] > 90) d.pts.shift();
    this.meta = { ry: roce(dx * 0.5, 84), rx: roce(-dy * 0.22, 26), rz: -roce(dx * 0.045, 9), y: roce(dy * 0.35, 46) };
    d.dx = dx;
    this.arranca();
  };

  soltar = (e: PointerEvent<HTMLDivElement>) => {
    const d = this.drag;
    if (!d || e.pointerId !== d.id) return;
    this.drag = null;
    this.meta = { ...CERO };
    const a = d.pts[0], z = d.pts[d.pts.length - 1], cancela = e.type === "pointercancel";
    const vel = cancela ? 0 : (z[1] - a[1]) / Math.max(16, e.timeStamp - a[0]);
    // Un gesto rápido basta para darle la vuelta; si es lento, hay que pasar de media tarjeta.
    if (!cancela && (Math.abs(vel) > 0.5 || Math.abs(d.dx || 0) > 190)) this.cara += 180 * Math.sign(Math.abs(vel) > 0.5 ? vel : d.dx!);
    this.arranca();
  };

  tecla = (e: KeyboardEvent<HTMLDivElement>) => {
    if (this.props.juega && (e.key === "Enter" || e.key === " ")) {
      e.preventDefault();
      this.gira(1);
    }
  };

  salir = () => {
    if (!this.drag && this.props.juega) {
      this.meta = { ...CERO };
      this.arranca();
    }
  };

  ancho(txt: string, fuente: string) {
    const k = fuente + txt;
    if (!(k in this.medidas)) {
      if (typeof document === "undefined") return 1;
      this.ctx ||= document.createElement("canvas").getContext("2d")!;
      this.ctx.font = fuente;
      this.medidas[k] = this.ctx.measureText(txt).width || 1;
    }
    return this.medidas[k];
  }

  valores() {
    const p = this.props, nm = p.nombre || "Nombre", ap = p.apellido || "Apellido";
    // Escala aprobada por número de letras, y si aun así no cabe en 364 px, se reduce a medida.
    const tope = nm.length <= 8 ? 80 : nm.length <= 10 ? 76 : 62;
    return {
      nm,
      ap,
      foto: p.foto || "",
      nmPx: Math.floor(Math.min(tope, (362 / this.ancho(nm, `100px ${this.fam.nm}`)) * 100)),
      apPx: Math.floor(Math.min(24, (362 / this.ancho(ap, `italic 700 100px ${this.fam.ap}`)) * 100) * 10) / 10,
    };
  }

  render() {
    const p = this.props, s = p.escala || 1, v = this.valores(), ini = p.iniciales || "";
    const cls = ["ac", p.cinta && (this.state.tres === "si" ? "tres" : this.state.tres ? "" : "espera"), p.juega && "juega", p.libre && "libre"].filter(Boolean).join(" ");
    const etiqueta = "Acreditación de builder" + (p.nombre ? ` de ${p.nombre} ${p.apellido || ""}` : " en blanco") + ". En el reverso, un código QR a hackuc3m.com." + (p.juega ? " Intro para darle la vuelta." : "");
    const nombre = (
      <div className="nb">
        <div className={p.nombre ? "nm" : "nm hueco"} style={{ fontSize: v.nmPx }}>{v.nm}</div>
        <div className={p.apellido ? "ap" : "ap hueco"} style={{ fontSize: v.apPx }}>{v.ap}</div>
      </div>
    );
    const comun = (
      <>
        <div className="marca-ac">
          <div className="wm">HackUC3M<i>’27</i></div>
          <div className="dt">XIX – XX · II · MMXXVII</div>
          <img className="vg" src={ARTE.vineta} alt="" draggable={false} />
        </div>
        {nombre}
        <div className="rl">BUILDER</div>
        <div className="grain" />
        <span className="penumbra" />
        <span className="luz" />
      </>
    );
    const brazo = (lado: string) => (
      <div className={`brazo ${lado}`} aria-hidden="true">
        <span className="lis" />
        <div className="row">
          {[1, 2, 3].map((t) => (
            <span key={t} className="u">HackUC3M</span>
          ))}
        </div>
      </div>
    );
    return (
      <div className={cls} style={{ width: 420 * s, height: 594 * s }} ref={(e) => { this.raiz = e; }}>
        {p.cinta && <canvas className="lienzo" ref={(e) => { this.lienzo = e; }} aria-hidden="true" />}
        <div className="ac-in" style={{ transform: `scale(${s})` }}>
          <div className="colgante" ref={(e) => { this.colgante = e; }}>
            {p.cinta && (
              <>
                {brazo("i")}
                {brazo("d")}
                <div className="crimp" aria-hidden="true" />
                <div className="ring" aria-hidden="true" />
              </>
            )}
            <div className="sombra" ref={(e) => { this.sombra = e; }} aria-hidden="true" />
            <div
              className="carta"
              ref={(e) => { this.carta = e; }}
              role={p.juega ? "button" : "img"}
              tabIndex={p.juega ? 0 : undefined}
              aria-label={etiqueta}
              onKeyDown={this.tecla}
              onPointerDown={this.coger}
              onPointerMove={this.mover}
              onPointerUp={this.soltar}
              onPointerCancel={this.soltar}
              onPointerLeave={this.salir}
            >
              {CANTOS.map((c) => (
                <div key={c} className="canto" style={{ transform: `translateZ(${c}px)` }} />
              ))}
              <div className="cara del">
                <div className="bd">
                  <img className="m" src={ARTE.madrid} alt="" draggable={false} />
                  <div className="band" />
                  <div className="slot" />
                  <div className="foto">
                    {v.foto ? (
                      <img key={v.foto} className="ph" src={v.foto} alt="" draggable={false} />
                    ) : (
                      <div className="mono">
                        <img src={ARTE.marco} alt="" draggable={false} />
                        <span className="ini">{ini[0] || ""}<b>{ini[1] || ""}</b></span>
                      </div>
                    )}
                  </div>
                  {comun}
                </div>
              </div>
              <div className="cara rev">
                <div className="bd">
                  <img className="m" src={ARTE.madrid} alt="" draggable={false} />
                  <div className="band" />
                  <div className="slot" />
                  <div className="foto">
                    <img className="qr" src={ARTE.qr} alt="" draggable={false} />
                  </div>
                  {comun}
                </div>
              </div>
            </div>
            {p.cinta && <div className="hook" aria-hidden="true" />}
          </div>
        </div>
      </div>
    );
  }
}
