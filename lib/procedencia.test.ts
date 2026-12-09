import assert from "node:assert/strict";
import { test } from "node:test";
import { enlaceDeProcedencia, esEtiqueta, etiquetaValida, proponerEtiqueta } from "./procedencia.ts";

test("procedencia: la etiqueta propuesta cumple la regla", () => {
  assert.equal(proponerEtiqueta("Cartel biblioteca EPS"), "cartel-biblioteca-eps");
  assert.equal(proponerEtiqueta("  Ñandú · Leganés!! "), "nandu-leganes");
  assert.equal(proponerEtiqueta("__Instagram__"), "instagram__");
  assert.equal(proponerEtiqueta("¿?"), "");
  const larga = proponerEtiqueta("a ".repeat(60));
  assert.ok(larga.length <= 64 && esEtiqueta(larga));
});

test("procedencia: la regla del servidor", () => {
  assert.equal(etiquetaValida(" Instagram "), "instagram");
  for (const mal of ["-instagram", "_x", "con espacio", "tildé", "a".repeat(65), "", 3, null])
    assert.equal(etiquetaValida(mal), null);
  assert.equal(etiquetaValida("a".repeat(64)), "a".repeat(64));
});

test("procedencia: el enlace va al dominio de producción", () => {
  assert.equal(enlaceDeProcedencia("eps"), "https://hackuc3m.com/?ref=eps#inscripcion");
});
