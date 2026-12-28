import assert from "node:assert/strict";
import { test } from "node:test";
import {
  barajar,
  erroresPublicacion,
  paraWeb,
  validEmpresaPublica,
  validInterno,
  validTrack,
  type Empresa,
  type EmpresaPublica,
  type Track,
} from "./empresas.ts";

const uuid = "0f8fad5b-d9cb-469f-a165-70867728950e";
const emp = (o: Partial<EmpresaPublica> = {}): EmpresaPublica => ({
  id: 1, nombre: "Kapia", web: null, corta: "", larga: "",
  isotipo: null, isologo: null, papel: null, ...o,
});
const trk = (o: Partial<Track> = {}): Track => ({ id: 1, empresaId: null, titulo: "", reto: "", premio: "", ...o });

test("empresa pública: nombre obligatorio, web solo https, logos solo de R2 o del repositorio", () => {
  assert.ok(validEmpresaPublica(emp()));
  assert.ok(!validEmpresaPublica(emp({ nombre: " " })));
  assert.ok(validEmpresaPublica(emp({ web: "https://kapia.es" })));
  assert.ok(!validEmpresaPublica(emp({ web: "http://kapia.es" })));
  assert.ok(validEmpresaPublica(emp({ isotipo: `/media/logo-${uuid}.svg`, isologo: "/logos/empresas/kapia-isologo.svg" })));
  assert.ok(!validEmpresaPublica(emp({ isotipo: "https://evil.example/x.svg" })));
  assert.ok(!validEmpresaPublica(emp({ isologo: `/media/logo-${uuid}.html` })));
  assert.ok(!validEmpresaPublica(emp({ corta: "x".repeat(61) })));
  assert.ok(validEmpresaPublica(emp({ papel: "jurado" })));
  assert.ok(!validEmpresaPublica(emp({ papel: "mecenas" as never })));
});

test("interno: solo la etapa, y de la lista", () => {
  assert.ok(validInterno({ etapa: "perdida" }));
  assert.ok(!validInterno({ etapa: "ganada" }));
  assert.ok(!validInterno({ etapa: "perdida", papel: "jurado" }));
  assert.ok(!validInterno({}));
});

test("web: la cinta lleva a todas las que participan, y cada una sale en un solo grupo (el track manda)", () => {
  const e = (id: number, nombre: string, o: Partial<Empresa> = {}): Empresa => ({
    ...emp({ id, nombre, isologo: "/logos/empresas/x.svg" }), etapa: "confirmada", ...o,
  });
  const web = paraWeb(
    [
      e(1, "Con track", { papel: "infra" }),
      e(2, "Jurado", { papel: "jurado" }),
      e(3, "Tecnología", { papel: "infra" }),
      e(4, "Organiza", { papel: "difusion", web: "https://aiscmadrid.com" }),
      e(5, "Sin confirmar", { papel: "jurado", etapa: "negociando" }),
      e(6, "Sin isologo", { papel: "jurado", isologo: null }),
      e(7, "No sale"),
    ],
    [trk({ id: 1 }), trk({ id: 2, empresaId: 1 }), trk({ id: 3, empresaId: 5 })],
  );
  const nombres = (l: { nombre: string }[]) => l.map((x) => x.nombre);
  assert.deepEqual(nombres(web.cinta).sort(), ["Con track", "Jurado", "Organiza", "Tecnología"]);
  assert.deepEqual(nombres(web.jurado), ["Jurado"]);
  assert.deepEqual(nombres(web.infra), ["Tecnología"]);
  assert.deepEqual(web.difusion, [{ nombre: "Organiza", isologo: "/logos/empresas/x.svg", web: "https://aiscmadrid.com" }]);
  assert.deepEqual(web.tracks.map((t) => t.empresa?.nombre ?? null), ["Con track", null, null]);
});

test("publicar: solo empresas confirmadas con track y una empresa por track", () => {
  const conf = new Set([1]);
  assert.equal(erroresPublicacion([emp()], [trk({ empresaId: 1 }), trk({ id: -1 })], conf), null);
  assert.match(erroresPublicacion([emp()], [trk({ empresaId: 2 })], conf)!, /confirmada/);
  assert.match(erroresPublicacion([emp()], [trk({ empresaId: 1 }), trk({ id: 2, empresaId: 1 })], conf)!, /dos tracks/);
  assert.ok(erroresPublicacion([emp()], [], conf));
  assert.ok(!validTrack(trk({ id: 0 })));
});

test("barajar: mismos elementos, sin tocar la lista original", () => {
  const l = [1, 2, 3, 4, 5, 6];
  const b = barajar(l, () => 0);
  assert.deepEqual([...b].sort(), l);
  assert.deepEqual(l, [1, 2, 3, 4, 5, 6]);
  assert.notDeepEqual(b, l);
});
