// Acreditación colgada en 3D: cinta de tela (partículas con restricciones), herraje de acero y cartulina mate.
// Unidades: px de la tarjeta (420 × 594). Origen en la ranura, Y hacia arriba. Solo dibuja mientras algo se mueve.
import {
  WebGLRenderer, Scene, PerspectiveCamera, DirectionalLight, PMREMGenerator, Mesh, Group, BufferGeometry, BufferAttribute,
  PlaneGeometry, BoxGeometry, TorusGeometry, CylinderGeometry, SphereGeometry, TubeGeometry, CatmullRomCurve3, Vector3, Vector4,
  MeshStandardMaterial, MeshBasicMaterial, ShaderMaterial, CanvasTexture, DataTexture,
  SRGBColorSpace, RepeatWrapping, BackSide, LinearFilter, LinearMipmapLinearFilter, PCFShadowMap, Color, CustomBlending, OneMinusDstAlphaFactor, OneFactor
} from 'three';

const W = 420, H = 594, GR = 8, RE = 15, BI = 1.5, PIV = 27, RAD = Math.PI / 180;
const CRIMP = 112, GIRO = 787; // alturas sobre la ranura: centro de la mordaza y eje del balanceo
const MA = 1.5; // grueso del marco de la foto
const K = 3; // resolución de la impresión

const lienzo = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; };
let semilla = 7; const azar = () => (semilla = (semilla * 16807) % 2147483647) / 2147483647;

// Familias de la tarjeta: next/font les cambia el nombre, así que llegan desde las variables CSS.
let F = { nm: "'DM Serif Display'", ap: "'Libre Baskerville'", ini: "'Cinzel Decorative'" };

// fetch y no <img>: así la imagen no «mancha» el lienzo y WebGL la acepta.
const cache = {};
function trae(src) {
  return cache[src] || (cache[src] = /^\/[^/]/.test(src)
    ? fetch(src).then((r) => { if (!r.ok) throw 0; return r.blob(); }).then(createImageBitmap)
    : new Promise((si, no) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.referrerPolicy = 'no-referrer'; i.onload = () => si(i); i.onerror = no; i.src = src; }));
}

/* ---------- Impresión de la tarjeta: la misma maqueta que el HTML ---------- */
function escribe(x, txt, izq, arriba, alto, ls = 0) {
  const m = x.measureText(txt), y = arriba + (alto - m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2 + m.fontBoundingBoxAscent;
  if (!ls) { x.fillText(txt, izq, y); return y; }
  for (let i = 0; i < txt.length; i++) x.fillText(txt[i], izq + x.measureText(txt.slice(0, i + 1)).width - x.measureText(txt[i]).width + i * ls, y);
  return y;
}
function cara(x, d, art, t, rev) {
  x.setTransform(K, 0, 0, K, 0, 0); x.globalCompositeOperation = 'source-over'; x.globalAlpha = 1; x.textAlign = 'left';
  x.drawImage(art.madrid, 0, 0, W, H);
  x.fillStyle = t.surface; x.fillRect(0, 0, W, 128);
  x.fillStyle = t.plum; x.fillRect(0, 126.5, W, 1.5);
  x.fillStyle = t.deep; x.font = '700 56px ' + t.caps;
  escribe(x, 'BUILDER', 5.6 + (W - 5.6 - x.measureText('BUILDER').width - 39.2) / 2, 56, 56, 5.6);
  // Nombre y apellido; en blanco, solo el contorno.
  const pon = (txt, f, top, alto, hay) => { x.font = f; x.fillStyle = hay ? t.ink : t.plum; x.globalAlpha = hay ? 1 : .3; escribe(x, txt, 28, top, alto); x.globalAlpha = 1; };
  pon(d.nm, "400 " + d.nmPx + "px " + F.nm, 158, d.nmPx * .95, d.hayNm);
  pon(d.ap, "italic 700 " + d.apPx + "px " + F.ap, 168 + d.nmPx * .95, d.apPx * 1.15, d.hayAp);
  // Recuadro
  const fx = 28, fy = H - 218, L = 190;
  x.fillStyle = t.cream; x.fillRect(fx, fy, L, L);
  if (rev) { x.drawImage(art.qr, fx + 5, fy + 5, L - 10, L - 10); marco(x, t, fx, fy, L); }
  // Firma
  x.fillStyle = t.ink; x.font = '400 28.6px ' + t.hand; const w2 = x.measureText('’27').width;
  x.font = '700 22px ' + t.caps; const w1 = x.measureText('HackUC3M').width + 8 * .22, wm = w1 + .88 + w2 + 3 * .22;
  const base = escribe(x, 'HackUC3M', 392 - wm, 492, 22, .22);
  x.font = '400 28.6px ' + t.hand; x.fillText('’27', 392 - w2 - .5, base);
  x.globalAlpha = .85; x.font = 'italic 400 12px ' + t.mono; const f = 'XIX – XX · II · MMXXVII', wf = x.measureText(f).width + f.length * .72;
  escribe(x, f, 392 - wf, 520, 12, .72);
  const vw = 26 * art.vineta.width / art.vineta.height; x.drawImage(art.vineta, 392 - Math.max(wm, wf) / 2 - vw / 2, 540, vw, 26);
  x.globalAlpha = 1;
  // Ranura: agujero de verdad.
  x.globalCompositeOperation = 'destination-out'; x.beginPath(); x.roundRect(172, 20, 76, 14, 7); x.fill();
}
// Marco único de la foto, del color del rol: ocupa del borde del cuadro a donde estaba el filete.
const marco = (x, t, fx, fy, L) => { x.fillStyle = t.marco; x.beginPath(); x.rect(fx, fy, L, L); x.rect(fx + MA, fy + MA, L - 2 * MA, L - 2 * MA); x.fill('evenodd'); };
// Recuadro de la foto o del monograma: va en su propia pieza para poder fundir uno en otro.
function recuadro(x, d, art, t) {
  const fx = 0, fy = 0, L = 190; x.setTransform(K, 0, 0, K, 0, 0); x.globalAlpha = 1; x.shadowBlur = 0; x.textAlign = 'left'; x.fillStyle = t.cream; x.fillRect(0, 0, L, L);
  if (d.img) {
    const i = d.img, iw = i.width, ih = i.height, l = Math.min(iw, ih);
    x.drawImage(i, (iw - l) / 2, (ih - l) / 2, l, l, fx, fy, L, L);
  } else {
    const aw = 175 * art.marco.width / art.marco.height;
    x.globalAlpha = .55; x.drawImage(art.marco, fx + (L - aw) / 2, fy + 7.5, aw, 175); x.globalAlpha = 1;
    x.font = "700 57px " + F.ini;
    const a = d.ini[0] || '', b = d.ini[1] || '', wa = x.measureText(a).width, wb = x.measureText(b).width, ix = fx + (L - wa - wb + 1.1) / 2, iy = fy + L * .44 - 28.5;
    x.shadowColor = t.cream;
    for (const s of [10, 6, 3, 0]) { x.shadowBlur = s * K; x.fillStyle = t.ink; escribe(x, a, ix, iy, 57); x.fillStyle = t.plum; escribe(x, b, ix + wa - 1.1, iy + 5.7, 57); }
    x.shadowBlur = 0;
  }
  marco(x, t, fx, fy, L);
}
/* ---------- Geometría de la tarjeta, con su curvatura ---------- */
function tira(aros) { // cose aros de puntos [x, y, z, nx, ny, nz]
  const n = aros[0].length, p = [], nm = [], ix = [];
  aros.forEach((a) => a.forEach((q) => { p.push(q[0], q[1], q[2]); nm.push(q[3], q[4], q[5]); }));
  for (let k = 0; k + 1 < aros.length; k++) for (let i = 0; i < n; i++) { const a = k * n + i, b = k * n + (i + 1) % n; ix.push(a, a + n, b, b, a + n, b + n); }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(nm), 3)); g.setIndex(ix); return g;
}
const X0 = -W / 2, Y1 = PIV, Y0 = PIV - H;
function contorno() { // [x, y, nx, ny], con las esquinas redondas, en sentido antihorario
  const p = [], N = 20;
  for (const [cx, cy, a0, lx, ly, l] of [[-X0 - RE, Y0 + RE, -90, 0, 1, H], [-X0 - RE, Y1 - RE, 0, -1, 0, W], [X0 + RE, Y1 - RE, 90, 0, -1, H], [X0 + RE, Y0 + RE, 180, 1, 0, W]]) {
    for (let i = 0; i <= 8; i++) { const a = (a0 + 90 * i / 8) * RAD; p.push([cx + RE * Math.cos(a), cy + RE * Math.sin(a), Math.cos(a), Math.sin(a)]); }
    const u = p[p.length - 1]; for (let i = 1; i < N; i++) p.push([u[0] + lx * (l - 2 * RE) * i / N, u[1] + ly * (l - 2 * RE) * i / N, u[2], u[3]]);
  }
  return p;
}
function canto() { // corte de la cartulina, con el filo matado: es lo que coge la luz y enseña el grueso
  const c = contorno(), z = GR / 2, aro = (d, h, n, f) => c.map(([x, y, a, b]) => [x - a * d, y - b * d, h, a * n, b * n, f]);
  return tira([aro(BI + 1.5, z - .4, .2, .98), aro(BI * .3, z - BI * .3, .71, .71), aro(0, z - BI, 1, 0), aro(0, BI - z, 1, 0), aro(BI * .3, BI * .3 - z, .71, -.71), aro(BI + 1.5, .4 - z, .2, -.98)]);
}
function ranura() { const p = []; for (const s of [1, -1]) for (let i = 0; i <= 12; i++) { const a = -Math.PI / 2 * s + Math.PI * i / 12; p.push([31 * s + 7 * Math.cos(a), 7 * Math.sin(a), Math.cos(a), Math.sin(a)]); } p.reverse(); return tira([GR / 2, -GR / 2].map((z) => p.map(([x, y, a, b]) => [x, y, z, -a, -b, 0]))); }
function plano(rev) { // rejilla con las esquinas llevadas al arco: el borde es geometría y sale limpio, sin recortes por transparencia
  const eje = (l) => { const u = []; for (let i = 0; i < 6; i++) u.push(RE * i / 6); for (let i = 0; i <= 18; i++) u.push(RE + (l - 2 * RE) * i / 18); for (let i = 5; i >= 0; i--) u.push(l - RE * i / 6); return u; };
  const ux = eje(W), uy = eje(H), n = ux.length, p = [], uv = [], ix = [], s = rev ? -1 : 1;
  uy.forEach((b, j) => ux.forEach((a, i) => {
    let x = (a - W / 2) * (1 - 2 * BI / W), y = (b - H / 2) * (1 - 2 * BI / H); const lx = W / 2 - RE, ly = H / 2 - RE, qx = Math.max(0, Math.abs(x) - lx), qy = Math.max(0, Math.abs(y) - ly);
    if (qx && qy) { const m = Math.max(qx, qy) / Math.hypot(qx, qy); x = Math.sign(x) * (lx + qx * m); y = Math.sign(y) * (ly + qy * m); }
    p.push(x * s, y + PIV - H / 2, s * GR / 2); uv.push(x / W + .5, y / H + .5);
    if (i && j) { const k = j * n + i; ix.push(k - n - 1, k - n, k, k - n - 1, k, k - 1); }
  }));
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(p.map((_, i) => i % 3 === 2 ? s : 0)), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2)); g.setIndex(ix); return g;
}
function curva(geos, cx, cy) {
  for (const g of geos) {
    const p = g.attributes.position, n = g.attributes.normal, o = g.userData.o || (g.userData.o = { p: p.array.slice(), n: n.array.slice() });
    for (let i = 0; i < p.count; i++) {
      const k = i * 3, x = o.p[k], y = o.p[k + 1], u = x / 210, v = y / H;
      p.array[k + 2] = o.p[k + 2] + cx * u * u + cy * v * v;
      const nz = o.n[k + 2], a = -2 * cx * u / 210 * nz, b = -2 * cy * v / H * nz, l = Math.hypot(o.n[k] + a, o.n[k + 1] + b, nz) || 1;
      n.array[k] = (o.n[k] + a) / l; n.array[k + 1] = (o.n[k + 1] + b) / l; n.array[k + 2] = nz / l;
    }
    p.needsUpdate = n.needsUpdate = true;
  }
}

/* ---------- Cinta ---------- */
const FI = 34, CO = 3, LARGO = 1000, ANCHO = 80, ANG = 13.47 * RAD, GROSOR = 2.6, REP = 400;
const CRUCE = 11; // filas en las que los dos ramales se solapan
class Cinta {
  constructor(lado) {
    this.lado = lado; const n = FI * CO; this.p = new Float32Array(n * 3); this.q = new Float32Array(n * 3); this.r = [];
    const dl = LARGO / (FI - 1), da = ANCHO / (CO - 1), id = (i, j) => i * CO + j, une = (a, b, l, k) => this.r.push([a * 3, b * 3, l, k]);
    for (let i = 0; i < FI; i++) for (let j = 0; j < CO; j++) {
      if (j) une(id(i, j), id(i, j - 1), da, 1);
      if (i) { une(id(i, j), id(i - 1, j), dl, 1); if (j) { une(id(i, j), id(i - 1, j - 1), Math.hypot(dl, da), .6); une(id(i, j - 1), id(i - 1, j), Math.hypot(dl, da), .6); } }
      if (j > 1) une(id(i, j), id(i, j - 2), da * 2, .5);
      if (i > 1) une(id(i, j), id(i - 2, j), dl * 2, .16);
    }
    this.r = new Float32Array(this.r.flat());
    // Reposo: recta, de la mordaza al cuello.
    for (let i = 0; i < FI; i++) for (let j = 0; j < CO; j++) { const v = this.sitio(i * dl, (j / (CO - 1) - .5) * ANCHO), k = id(i, j) * 3; this.p.set(v, k); }
    this.q.set(this.p); this.fijos = this.p.slice();
    this.geo = this.malla();
  }
  sitio(a, b) { const s = Math.sin(ANG) * this.lado, c = Math.cos(ANG); return [a * s + b * c, CRIMP + a * c - b * s, this.lado * 2.4 + this.lado * 34 * (a / LARGO)]; }
  malla() {
    // Sección cerrada: cara, envés y los dos orillos.
    const M = CO * 2 + 4, pos = new Float32Array(FI * M * 3), uv = new Float32Array(FI * M * 2), ix = [];
    for (let i = 0; i < FI; i++) for (let j = 0; j < M; j++) {
      const k = (i * M + j) * 2, f = j < CO ? 1 - j / (CO - 1) : j < CO * 2 ? 1 - (j - CO) / (CO - 1) : .01;
      uv[k] = i / (FI - 1) * LARGO / REP; uv[k + 1] = f;
      if (i && j !== CO - 1 && j !== CO * 2 - 1 && j !== CO * 2 + 1 && j < M - 1) { const a = (i - 1) * M + j, b = a + 1, c = a + M, d = c + 1; ix.push(a, b, c, b, d, c); }
    }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(pos, 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(pos.length), 3)); g.setAttribute('uv', new BufferAttribute(uv, 2)); g.setIndex(ix); return g;
  }
  ata(mueve) { // las dos filas de abajo van dentro de la mordaza; la de arriba, al cuello
    for (const i of [0, 1, FI - 1]) for (let j = 0; j < CO; j++) { const k = (i * CO + j) * 3, f = this.fijos, v = i < 2 ? mueve(f[k], f[k + 1], f[k + 2]) : [f[k], f[k + 1] + (this.baja || 0), f[k + 2]]; this.p.set(v, k); this.q.set(v, k); }
  }
  paso(h, peso, giro) {
    const { p, q, r } = this, a = CO * 2 * 3, z = (FI - 1) * CO * 3, g = -2600 * peso * h * h, s = Math.sin(giro), c = Math.cos(giro), R = r.length; let mov = 0;
    for (let k = a; k < z; k += 3) for (let e = 0; e < 3; e++) { const v = (p[k + e] - q[k + e]) * .965; q[k + e] = p[k + e]; p[k + e] += v + (e === 1 ? g : 0); mov = Math.max(mov, Math.abs(v)); }
    for (let n = 0; n < 10; n++) {
      for (let m = 0; m < R; m += 4) {
        const i = r[m], j = r[m + 1], wi = i >= a && i < z ? 1 : 0, wj = j >= a && j < z ? 1 : 0, w = wi + wj; if (!w) continue;
        const dx = p[j] - p[i], dy = p[j + 1] - p[i + 1], dz = p[j + 2] - p[i + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1, f = r[m + 3] * (d - r[m + 2]) / d / w;
        if (wi) { p[i] += dx * f; p[i + 1] += dy * f; p[i + 2] += dz * f; } if (wj) { p[j] -= dx * f; p[j + 1] -= dy * f; p[j + 2] -= dz * f; }
      }
      // Cada ramal se queda a su lado del plano de la mordaza: donde se cruzan, nunca se atraviesan.
      for (let k = a; k < CRUCE * CO * 3; k += 3) { const d = ((p[k] - this.ox) * s + p[k + 2] * c) * this.lado - 2.4; if (d < 0) { p[k] -= d * s * this.lado; p[k + 2] -= d * c * this.lado; } }
    }
    return mov;
  }
  cose() {
    const { p } = this, M = CO * 2 + 4, P = this.geo.attributes.position, N = this.geo.attributes.normal, t = GROSOR / 2;
    for (let i = 0; i < FI; i++) for (let j = 0; j < CO; j++) {
      const at = (a, b) => (Math.max(0, Math.min(FI - 1, a)) * CO + Math.max(0, Math.min(CO - 1, b))) * 3, u = at(i + 1, j), d = at(i - 1, j), e = at(i, j + 1), o = at(i, j - 1), k = at(i, j);
      const ax = p[e] - p[o], ay = p[e + 1] - p[o + 1], az = p[e + 2] - p[o + 2], bx = p[u] - p[d], by = p[u + 1] - p[d + 1], bz = p[u + 2] - p[d + 2];
      let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx; const l = Math.hypot(nx, ny, nz) || 1, la = Math.hypot(ax, ay, az) || 1; nx /= l; ny /= l; nz /= l;
      const pon = (m, s, mx, my, mz) => { const q = (i * M + m) * 3; P.array[q] = p[k] + nx * t * s; P.array[q + 1] = p[k + 1] + ny * t * s; P.array[q + 2] = p[k + 2] + nz * t * s; N.array[q] = mx; N.array[q + 1] = my; N.array[q + 2] = mz; };
      const r = (j / (CO - 1) - .5) * .34, cx = ax / la * r, cy = ay / la * r, cz = az / la * r; // el tejido se abomba un poco hacia los orillos
      pon(j, 1, nx + cx, ny + cy, nz + cz); pon(CO * 2 - 1 - j, -1, -nx + cx, -ny + cy, -nz + cz);
      if (!j) { pon(CO * 2, -1, -ax / la, -ay / la, -az / la); pon(CO * 2 + 1, 1, -ax / la, -ay / la, -az / la); }
      if (j === CO - 1) { pon(CO * 2 + 2, 1, ax / la, ay / la, az / la); pon(CO * 2 + 3, -1, ax / la, ay / la, az / la); }
    }
    P.needsUpdate = N.needsUpdate = true; this.geo.boundingSphere = null;
  }
}
function normales(n, alto, fuerza) { // mapa de normales a partir de una función de altura periódica
  const d = new Uint8Array(n * n * 4);
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const dx = (alto((i + 1) / n, j / n) - alto((i - 1) / n, j / n)) * fuerza, dy = (alto(i / n, (j + 1) / n) - alto(i / n, (j - 1) / n)) * fuerza, l = Math.hypot(dx, dy, 1), k = (j * n + i) * 4; d[k] = 127.5 - dx / l * 127.5; d[k + 1] = 127.5 - dy / l * 127.5; d[k + 2] = 127.5 + 127.5 / l; d[k + 3] = 255; }
  const t = new DataTexture(d, n, n); t.wrapS = t.wrapT = RepeatWrapping; t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}

/* ---------- Herraje ---------- */
function tubo(pts, radio, seg = 60) {
  const c = new CatmullRomCurve3(pts.map(([x, y]) => new Vector3(x, y, 0))), g = new TubeGeometry(c, seg, 1, 14), p = g.attributes.position, v = new Vector3();
  for (let i = 0; i <= seg; i++) { c.getPointAt(i / seg, v); const r = radio(i / seg); for (let j = 0; j <= 14; j++) { const k = (i * 15 + j) * 3; for (let e = 0; e < 3; e++) p.array[k + e] = v.getComponent(e) + (p.array[k + e] - v.getComponent(e)) * r; } }
  const tapa = [0, 1].map((e) => { c.getPointAt(e, v); const s = new SphereGeometry(radio(e), 14, 10); s.translate(v.x, v.y, 0); return s; });
  return [g, ...tapa];
}
function entorno(g, metal) {
  const s = new Scene(), pon = (w, h, d, x, y, z, c, i) => { const m = new Mesh(new BoxGeometry(w, h, d), new MeshBasicMaterial({ color: new Color(c).multiplyScalar(i), side: w === 20 ? BackSide : 0 })); m.position.set(x, y, z); s.add(m); };
  if (metal) { // plató de joyería: casi todo oscuro, y pocas luces muy claras y de borde duro. El metal solo es lo que refleja.
    pon(20, 20, 20, 0, 0, 0, '#5b4d55', .5);
    pon(3.4, 11, .2, -4.6, 1.5, 9, '#fff6e8', 5.5); pon(.5, 13, .2, 1.1, 0, 9, '#ffffff', 5); pon(1.5, 13, .2, 5.8, 0, 8.6, '#ffeedd', 1.7);
    pon(1.6, 14, .2, -1.2, 0, 8.8, '#160a12', .6); pon(18, .2, 9, 0, 9.4, 2, '#fffaf2', 4); pon(18, .2, 12, 0, -9.4, 0, '#c49db5', .55);
    pon(.2, 12, 5, -9.4, 0, 1, '#fff3dd', 6); pon(.2, 12, 2, 9.4, 0, 2, '#fff3dd', 4);
  } else {
    pon(20, 20, 20, 0, 0, 0, '#e6dccb', .62);
    pon(.2, 7, 6, -8, 3.5, 4, '#fff3dd', 11); pon(5, .2, 4, 1, 9, 3, '#fff8ec', 6); pon(.2, 8, 1.2, 8, 1, 3, '#fff3dd', 5);
    pon(1.6, 12, .2, -3.2, 0, 9, '#2c1425', .5); pon(2.2, 12, .2, 4.6, 0, 9, '#2c1425', .5); pon(18, 3, .2, 0, -5, 8.8, '#4a3040', .6);
  }
  return g.fromScene(s, metal ? .006 : .025).texture;
}
// Mordaza: chapa estampada. Cantos en media caña, cara algo abombada y dos nervios hundidos.
function mordaza(w, h, gr) {
  const nx = 72, ny = 36, p = [], uv = [], ix = [], R = 4.5;
  for (const s of [1, -1]) for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
    const e = (u) => .5 - .5 * Math.cos(Math.PI * u), x = (e(i / nx) - .5) * w, y = (e(j / ny) - .5) * h;
    const qx = Math.max(0, Math.abs(x) - w / 2 + R), qy = Math.max(0, Math.abs(y) - h / 2 + R), d = Math.min(1, Math.hypot(qx, qy) / R), f = Math.hypot(qx, qy) > R ? R / Math.hypot(qx, qy) : 1;
    const X = Math.sign(x) * (Math.abs(x) - qx + qx * f), Y = Math.sign(y) * (Math.abs(y) - qy + qy * f);
    const nervio = Math.exp(-Math.pow((Math.abs(Y) - 5.2) / 1.5, 2)) * Math.min(1, Math.max(0, (w / 2 - 9 - Math.abs(X)) / 4));
    p.push(X, Y, s * (gr / 2 * Math.sqrt(Math.max(0, 1 - d * d)) + (1 - d) * (2.6 * (1 - Math.pow(2 * X / w, 2)) - 1.7 * nervio))); uv.push(i / nx, j / ny);
    if (i && j) { const k = (s > 0 ? 0 : (nx + 1) * (ny + 1)) + j * (nx + 1) + i, a = k - nx - 2, b = k - nx - 1, c = k - 1; if (s > 0) ix.push(a, b, c, b, k, c); else ix.push(a, c, b, b, c, k); }
  }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2)); g.setIndex(ix); g.computeVertexNormals(); return g;
}

/* ---------- Sombra en la pared ----------
   No sale de un mapa de sombras: se calcula con la silueta. Cada pieza proyecta un paralelogramo difuminado (caja convolucionada con una gaussiana),
   y la pared siempre queda detrás del punto más hondo de la tarjeta. Así nunca se cortan, gire lo que gire, y la pared no puede dar sombra a la tarjeta. */
const CAJAS = 12, LUZ = [.36, -.46], AIRE = 46; // hacia dónde cae la sombra por unidad de separación, y separación en reposo
const PARED = {
  vertexShader: 'varying vec2 q; void main() { q = (modelMatrix * vec4(position, 1.)).xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: `varying vec2 q; uniform vec4 uC[${CAJAS}], uE[${CAJAS}]; uniform vec3 uT;
    float S(float x) { return 1. / (1. + exp(-1.7 * x)); }
    void main() {
      float tela = 0., carta = 0.;
      for (int i = 0; i < ${CAJAS}; i++) {
        vec2 d = q - uC[i].xy, a = uE[i].xy, b = uE[i].zw; float la = length(a) + 1e-3, lb = length(b) + 1e-3;
        vec2 na = vec2(-b.y, b.x) / lb, nb = vec2(-a.y, a.x) / la; // normales a cada par de lados
        float wa = abs(dot(a, na)), wb = abs(dot(b, nb)), x = dot(d, na), y = dot(d, nb);
        float s = uC[i].z + uC[i].w * clamp(x / max(wa, 1.), -1., 1.) * sign(dot(a, na)); s = max(s, 4.);
        float c = (S((x + wa) / s) - S((x - wa) / s)) * (S((y + wb) / s) - S((y - wb) / s));
        if (i == 0) carta = c; else tela += c;
      }
      float o = 1. - (1. - carta * .34) * (1. - min(tela, 1.) * .3); gl_FragColor = vec4(uT * o, o);
    }`
};

export async function creaColgante({ canvas, estilo, art: rutas, quieto }) {
  const art = {}; await Promise.all(Object.keys(rutas).map(async (k) => { art[k] = await trae(rutas[k]); }));
  const v = (n) => estilo.getPropertyValue(n).trim();
  F = { nm: v('--f-nombre') || F.nm, ap: v('--f-apellido') || F.ap, ini: v('--f-iniciales') || F.ini };
  const t = { surface: v('--surface'), plum: v('--plum'), deep: v('--plum-deep'), ink: v('--ink'), cream: v('--cream'), marco: v('--marco') || v('--plum'), caps: v('--caps'), hand: v('--hand'), mono: v('--mono') };
  await Promise.all(["700 56px " + t.caps, "400 28px " + t.hand, "italic 400 12px " + t.mono, "400 80px " + F.nm, "italic 700 24px " + F.ap, "700 57px " + F.ini].map((f) => document.fonts.load(f).catch(() => {})));
  const r = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  r.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2)); r.shadowMap.enabled = true; r.shadowMap.type = PCFShadowMap;
  const esc = new Scene(), cam = new PerspectiveCamera(30, 1, 200, 4000), af = Math.min(8, r.capabilities.getMaxAnisotropy());
  r.debug.checkShaderErrors = false; // preguntar por errores obliga a esperar a la gráfica
  const gen = new PMREMGenerator(r), amb = entorno(gen), ambM = entorno(gen, true); gen.dispose();
  const sol = new DirectionalLight('#f6f8ff', 1.75); sol.position.set(-430, 560, 1150); sol.target.position.set(0, -200, 0); esc.add(sol, sol.target);
  const relleno = new DirectionalLight('#f6f8ff', 1.01); relleno.position.set(760, -60, 960); esc.add(relleno); // rebote de la sala: que de perfil no se vuelva gris
  // Este mapa solo sirve para lo que el herraje y la cinta dejan caer sobre la tarjeta: es pequeño y va ceñido a la ranura.
  sol.castShadow = true; sol.shadow.mapSize.set(1024, 1024); Object.assign(sol.shadow.camera, { left: -210, right: 210, top: 330, bottom: -90, near: 100, far: 2400 }); sol.shadow.bias = -.002; sol.shadow.normalBias = 1.5; sol.shadow.radius = 4;
  const vec = () => Array.from({ length: CAJAS }, () => new Vector4()), up = { uC: { value: vec() }, uE: { value: vec() }, uT: { value: new Color(t.ink).convertLinearToSRGB() } };
  const pared = new Mesh(new PlaneGeometry(5000, 5000), new ShaderMaterial({ ...PARED, uniforms: up, depthTest: false, depthWrite: false, transparent: true, premultipliedAlpha: true, blending: CustomBlending, blendSrc: OneMinusDstAlphaFactor, blendDst: OneFactor, blendSrcAlpha: OneMinusDstAlphaFactor, blendDstAlpha: OneFactor })); pared.position.z = -AIRE; pared.frustumCulled = false; esc.add(pared); // se pinta «por debajo» de lo ya dibujado

  const colgante = new Group(), tarjeta = new Group(), herraje = new Group(), gancho = new Group(), mundo = new Group(); esc.add(mundo); mundo.add(colgante); colgante.add(herraje, gancho, tarjeta);
  const pieza = (g, m, padre, sombra = true) => { const o = new Mesh(g, m); o.castShadow = sombra; o.receiveShadow = true; padre.add(o); return o; };

  // Tarjeta
  const textura = (c, color) => { const x = new CanvasTexture(c); if (color) x.colorSpace = SRGBColorSpace; x.anisotropy = af; return x; };
  const caras = [0, 1].map(() => { const [c, x] = lienzo(W * K, H * K); return { c, x, t: textura(c, true) }; }), [cr, xr] = lienzo(W * 2, H * 2), relieve = textura(cr);
  const papel = (map) => new MeshStandardMaterial({ map, bumpMap: relieve, bumpScale: 1.1, roughness: .94, metalness: 0, envMap: amb, envMapIntensity: .32, alphaTest: .5, alphaToCoverage: true });
  const borde = new MeshStandardMaterial({ color: '#f1e8d8', roughness: 1, envMap: amb, envMapIntensity: .32 });
  const geos = [plano(), plano(true), canto(), ranura()];
  [papel(caras[0].t), papel(caras[1].t), borde, borde].forEach((m, i) => pieza(geos[i], m, tarjeta, false)); //

  // Foto: al cambiar, la nueva se graba a líneas desde el centro y luego coge el color, como una plancha que se entinta.
  const fotos = [0, 1].map(() => { const [c, x] = lienzo(190 * K, 190 * K); return { c, x, t: textura(c, true) }; }), ruido = textura(art.fibra); ruido.wrapS = ruido.wrapT = RepeatWrapping;
  const uf = { uB: { value: fotos[1].t }, uR: { value: ruido }, uP: { value: 0 }, uT: { value: new Color(t.deep) }, uC: { value: new Color(t.cream) } };
  const gf = new PlaneGeometry(190, 190, 10, 10); gf.translate(X0 + 123, Y0 + 123, GR / 2 + .25); geos.push(gf);
  const mf = new MeshStandardMaterial({ map: fotos[0].t, roughness: .9, metalness: 0, envMap: amb, envMapIntensity: .32 });
  mf.onBeforeCompile = (p) => { Object.assign(p.uniforms, uf); p.fragmentShader = p.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uB, uR; uniform float uP; uniform vec3 uT, uC;').replace('#include <map_fragment>', `
    vec3 colA = texture2D(map, vMapUv).rgb, colB = texture2D(uB, vMapUv).rgb, colF = colA;
    if (uP > 0.) {
      float n = texture2D(uR, vMapUv * .42).r, d = length(vMapUv - vec2(.5, .54)) * 1.25 + (n - .78) * .9;
      float lum = pow(dot(colB, vec3(.3, .59, .11)), .45);
      vec2 q = vMapUv * 190.; float onda = q.y * .86 + q.x * .5 + sin(q.x * .05 + lum * 5.) * 1.6;
      float linea = abs(fract(onda / 3.1) - .5) * 2., w = fwidth(onda / 3.1) * 2.;
      vec3 buril = mix(uC, uT, smoothstep(lum + w, lum - w, linea) * .92);
      float a = smoothstep(0., .16, uP * 1.75 - d), b = smoothstep(0., .5, uP * 2.6 - 1.15 - d);
      colF = mix(mix(colA, buril, a), colB, b);
    }
    diffuseColor.rgb *= colF;`); };
  pieza(gf, mf, tarjeta, false);

  // Cinta
  const tela = textura(art.cinta, true); tela.wrapS = RepeatWrapping;
  const canale = normales(16, (a, b) => Math.abs(Math.sin(Math.PI * (a + (b > .5 ? .5 : 0)))) * .7 + Math.abs(Math.sin(Math.PI * b * 2)) * .3, 1.5); canale.repeat.set(REP / 2.5, ANCHO / 3.2); canale.anisotropy = af;
  const raso = new MeshStandardMaterial({ map: tela, normalMap: canale, roughness: .7, envMap: amb, envMapIntensity: .75 });
  // Brillo de raso al sesgo. A mano: el «sheen» de Three.js tarda 0,3 s en compilar y aquí no se nota la diferencia.
  raso.onBeforeCompile = (p) => { p.fragmentShader = p.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += vec3(.52, .3, .46) * pow(1. - abs(dot(normal, normalize(vViewPosition))), 2.5) * .5;'); };
  const cintas = [new Cinta(-1), new Cinta(1)]; cintas.forEach((c) => { const m = pieza(c.geo, raso, mundo); m.frustumCulled = false; });

  // Herraje: mordaza, argolla y mosquetón
  const cepillo = (() => { const [c, x] = lienzo(256, 128); x.fillStyle = '#808080'; x.fillRect(0, 0, 256, 128); for (let i = 0; i < 900; i++) { const g = Math.floor(60 + azar() * 140); x.fillStyle = `rgba(${g},${g},${g},.35)`; x.fillRect(azar() * 300 - 60, azar() * 128, 40 + azar() * 200, .5 + azar()); } return textura(c); })();
  const acero = new MeshStandardMaterial({ color: '#bcb9b8', metalness: 1, roughness: .15, envMap: ambM, envMapIntensity: 1 });
  const chapa = new MeshStandardMaterial({ color: '#aeabaa', metalness: 1, roughness: .46, roughnessMap: cepillo, bumpMap: cepillo, bumpScale: .5, envMap: ambM, envMapIntensity: 1 });
  const mord = pieza(mordaza(96, 31, 12), chapa, herraje); mord.position.y = CRIMP - .5;
  const oreja = pieza(new TorusGeometry(6.2, 2.3, 12, 28), acero, herraje); oreja.rotation.y = Math.PI / 2; oreja.position.y = 93.5;
  const aro = pieza(new TorusGeometry(14, 2.5, 16, 56), acero, herraje); aro.position.y = 77;
  const ojo = pieza(new TorusGeometry(6, 2.2, 12, 28), acero, gancho); ojo.rotation.y = Math.PI / 2; ojo.position.y = 60.5;
  const cil = (a, b, h, y) => { const o = pieza(new CylinderGeometry(a, b, h, 28), acero, gancho); o.position.y = y; };
  cil(4.4, 6.6, 3, 53.5); cil(6.6, 6.6, 5.5, 49.2); cil(5, 5, 1.6, 45.8); cil(7, 5.6, 5.5, 42.4);
  tubo([[0, 41], [7, 36.5], [11.6, 27], [11.2, 14], [5.5, 4.6], [-2, 2.4], [-8.6, 6.4], [-10.6, 14]], (u) => 3.9 - 1.1 * u).forEach((g) => pieza(g, acero, gancho));
  tubo([[-10.2, 15.5], [-8.4, 27], [-2.6, 38]], () => 2.1, 20).forEach((g) => pieza(g, acero, gancho));
  tubo([[-9.4, 25], [-14.2, 28.5]], (u) => 1.9 + .5 * u, 8).forEach((g) => pieza(g, acero, gancho));

  /* Pintar y mover */
  const GRAV = 13000, TIRO = 2300; // px/s² y 1/s²
  let pose = { ry: 0, rx: 0, rz: 0, y: 0 }, ant = pose, curv = [3, 5], vcur = [0, 0], listo = false, raf = 0, vivo = true, quietos = 0, t0 = 0, revela = 0, caida = 0, vcaida = 0, cuello = 0, choque = null, resto = 0, peso = 1;
  function coloca() {
    const a = -pose.rz * RAD; colgante.rotation.z = a; colgante.position.set(GIRO * Math.sin(a), GIRO - GIRO * Math.cos(a) - pose.y + caida - cuello, 0);
    tarjeta.rotation.set(-pose.rx * RAD, pose.ry * RAD, 0);
    gancho.rotation.set(-pose.rx * .45 * RAD, (pose.ry + 38) * RAD, 0);
    const rel = Math.sin(pose.ry * RAD) * 9; herraje.rotation.y = rel * RAD;
    const c = Math.cos(a), s = Math.sin(a), cy = Math.cos(rel * RAD), sy = Math.sin(rel * RAD), px = colgante.position.x, py = colgante.position.y;
    const mueve = (x, y, z) => { const X = x * cy + z * sy; return [X * c - y * s + px, X * s + y * c + py, -x * sy + z * cy]; };
    const o = mueve(0, CRIMP, 0); cintas.forEach((k) => { k.baja = -pose.y * .9; k.ox = o[0]; k.ata(mueve); }); giroM = rel * RAD;
  }
  let giroM = 0, suelta = true; const v3 = new Vector3(), esq = [0, 0, 0, 0].map(() => new Vector3());
  function sombrea() {
    esc.updateMatrixWorld();
    [[X0, Y0], [-X0, Y0], [X0, Y1], [-X0, Y1]].forEach(([x, y], i) => tarjeta.localToWorld(esq[i].set(x, y, 0)));
    const fondo = Math.min(...esq.map((e) => e.z), 0), hondo = (z) => AIRE + (z - fondo) * .55;
    const P = esq.map((e) => { const h = hondo(e.z); return [e.x + LUZ[0] * h, e.y + LUZ[1] * h, h]; }), C = up.uC.value, E = up.uE.value;
    const m = (f) => [0, 1, 2].map((e) => f(P[0][e], P[1][e], P[2][e], P[3][e]) / 4), c = m((a, b, d, e) => a + b + d + e), A = m((a, b, d, e) => b + e - a - d), B = m((a, b, d, e) => d + e - a - b);
    C[0].set(c[0], c[1], c[2] * .42, A[2] * .42); E[0].set(A[0], A[1], B[0], B[1]);
    let n = 1; const caja = (ax, ay, az, bx, by, bz, ancho) => { const h = hondo((az + bz) / 2), dx = (bx - ax) / 2, dy = (by - ay) / 2, l = Math.hypot(dx, dy) || 1; C[n].set((ax + bx) / 2 + LUZ[0] * h, (ay + by) / 2 + LUZ[1] * h, h * .42, 0); E[n++].set(-dy / l * ancho, dx / l * ancho, dx, dy); };
    for (const k of cintas) for (let i = 0; i < 5; i++) { const a = (Math.round(i * i / 25 * (FI - 1)) * CO + 1) * 3, b = (Math.round((i + 1) * (i + 1) / 25 * (FI - 1)) * CO + 1) * 3, p = k.p, y = mundo.position.y; caja(p[a], p[a + 1] + y, p[a + 2], p[b], p[b + 1] + y, p[b + 2], ANCHO / 2); }
    colgante.localToWorld(v3.set(0, 95, 0)); const x = v3.x, y = v3.y; colgante.localToWorld(v3.set(0, 14, 0)); caja(x, y, 0, v3.x, v3.y, 0, 9);
  }
  function pinta() { curva(geos, curv[0], curv[1]); cintas.forEach((c) => c.cose()); sombrea(); r.render(esc, cam); }
  function cuadro(now) {
    raf = 0; if (!vivo) return;
    const dt = Math.min(.05, Math.max(.001, (now - t0) / 1000)); t0 = now;
    // La cartulina cede por inercia: se abarquilla contra el giro y vuelve.
    const meta = [3 + Math.max(-15, Math.min(15, (pose.ry - ant.ry) / dt * -.02)), 5 + Math.max(-20, Math.min(20, (pose.rx - ant.rx) / dt * .07))]; ant = pose;
    for (let n = 0; n < 4; n++) for (const i of [0, 1]) { vcur[i] += (190 * (meta[i] - curv[i]) - 15 * vcur[i]) * dt / 4; curv[i] += vcur[i] * dt / 4; }
    // Caída de verdad: gravedad sin freno hasta que la cinta se tensa; ahí la cinta tira (solo tira, nunca empuja), se estira un poco y rebota.
    if (caida || vcaida) {
      peso = 1; for (let n = 0; n < 16; n++) {
        const h = dt / 16, tira = Math.max(0, TIRO * (GRAV / TIRO - caida)), tensa = tira > 0;
        if (tensa && choque && vcaida < -200) { const f = choque; choque = null; f(-vcaida); }
        vcaida += (-GRAV + tira - (tensa ? 30 * vcaida : 0)) * h; caida += vcaida * h;
      }
      if (choque) { cuello = Math.max(0, caida); peso = 0; } else cuello = Math.max(0, caida) * .5;
      if (!choque && Math.abs(caida) < .15 && Math.abs(vcaida) < 12) caida = vcaida = cuello = 0; mundo.position.y = cuello;
    }
    if (revela) { const u = Math.min(1, (now - revela) / 1500); uf.uP.value = Math.max(.0001, 1 - Math.pow(1 - u, 1.9)); if (u === 1) { revela = 0; uf.uP.value = 0; fotos[0].x.setTransform(1, 0, 0, 1, 0, 0); fotos[0].x.drawImage(fotos[1].c, 0, 0); fotos[0].t.needsUpdate = true; } }
    coloca(); let mov = 0; resto = Math.min(resto + dt, .05); while (resto >= 1 / 120) { resto -= 1 / 120; cintas.forEach((c) => { mov = Math.max(mov, c.paso(1 / 120, peso, giroM)); }); }
    pinta();
    quietos = !revela && !caida && mov < .05 && Math.abs(vcur[0]) + Math.abs(vcur[1]) < .4 ? quietos + 1 : 0;
    if (quietos < 8) raf = requestAnimationFrame(cuadro);
  }
  function asienta() { coloca(); for (let i = 0; i < 24; i++) cintas.forEach((c) => c.paso(1 / 120, 1, giroM)); curv = [3, 5]; vcur = [0, 0]; ant = pose; pinta(); }
  const despierta = () => { if (!listo || !suelta) return; quietos = 0; if (quieto()) { asienta(); return; } if (!raf) { t0 = performance.now() - 16; raf = requestAnimationFrame(cuadro); } };
  let vez = 0, escrito = '', puesta = null;
  const api = {
    entra(alto, alChocar) { if (quieto()) { alChocar(0); return; } caida = cuello = alto; vcaida = 0; choque = alChocar; mundo.position.y = cuello; coloca(); pinta();
      // Se suelta cuando la gráfica ya va a ritmo (tres cuadros seguidos a tiempo): los primeros compilan y se comerían media caída.
      suelta = false; let n = 0, ult = performance.now(); const t = ult;
      const mira = () => { if (!vivo) return; const y = performance.now(); n = y - ult < 40 ? n + 1 : 0; ult = y; if (n < 3 && y - t < 1500) { pinta(); requestAnimationFrame(mira); } else { suelta = true; despierta(); } }; requestAnimationFrame(mira);
    },
    alto: () => caida,
    pose(p) { pose = { ...p }; despierta(); },
    async datos(d) {
      const yo = ++vez; let img = null; if (d.foto) try { img = await trae(d.foto); } catch {}
      if (yo !== vez || !vivo) return; d = { ...d, img };
      const txt = [d.nm, d.ap, d.nmPx, d.apPx, d.hayNm, d.hayAp].join('|');
      if (txt !== escrito) {
        escrito = txt; caras.forEach((c, i) => { cara(c.x, d, art, t, i === 1); c.t.needsUpdate = true; });
        xr.globalAlpha = 1; xr.fillStyle = xr.createPattern(art.fibra, 'repeat'); xr.fillRect(0, 0, W * 2, H * 2); xr.globalAlpha = .34; xr.drawImage(caras[0].c, 0, 0, W * 2, H * 2); xr.globalAlpha = 1; relieve.needsUpdate = true;
      }
      const src = img ? d.foto : '';
      if (revela) { fotos[0].x.setTransform(1, 0, 0, 1, 0, 0); fotos[0].x.drawImage(fotos[1].c, 0, 0); fotos[0].t.needsUpdate = true; revela = 0; uf.uP.value = 0; }
      if (src !== puesta && puesta !== null && listo && !quieto()) { recuadro(fotos[1].x, d, art, t); fotos[1].t.needsUpdate = true; revela = performance.now(); despierta(); }
      else { recuadro(fotos[0].x, d, art, t); fotos[0].t.needsUpdate = true; }
      puesta = src;
      if (listo) r.render(esc, cam);
    },
    mide(w, h, x, y, s) { // x, y: dónde cae la ranura dentro del lienzo
      const D = 1500; r.setSize(w, h, false); cam.aspect = w / h; cam.fov = 2 * Math.atan(h / s / 2 / D) / RAD; cam.position.set((w / 2 - x) / s, (y - h / 2) / s, D); cam.updateProjectionMatrix();
      if (!listo) { listo = true; asienta(); } else r.render(esc, cam);
    },
    fuera() { vivo = false; cancelAnimationFrame(raf); esc.traverse((o) => { if (o.geometry) o.geometry.dispose(); }); [tela, canale, cepillo, relieve, amb, ambM, caras[0].t, caras[1].t, fotos[0].t, fotos[1].t, ruido].forEach((x) => x.dispose()); r.dispose(); r.forceContextLoss(); }
  };
  if (r.compileAsync) await r.compileAsync(esc, cam); // los sombreadores se preparan en segundo plano, sin congelar la página
  return api;
};
