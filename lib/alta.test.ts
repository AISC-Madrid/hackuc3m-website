import assert from "node:assert/strict";
// @ts-expect-error -- @types/node 20 no trae node:sqlite; Node 22 sí.
import { DatabaseSync } from "node:sqlite";
import { test } from "node:test";
import { crearEnlace, crearInscripcion, validarAlta } from "./alta.ts";

// Las tablas de hackuc3m-internal, con lo que importa aquí: columnas obligatorias y claves únicas.
const TABLAS = `
  CREATE TABLE personas (id INTEGER PRIMARY KEY, nombre TEXT NOT NULL, email TEXT NOT NULL UNIQUE COLLATE NOCASE);
  CREATE TABLE staff (persona_id INTEGER PRIMARY KEY, nivel TEXT NOT NULL);
  CREATE TABLE enlaces (hash TEXT PRIMARY KEY, persona_id INTEGER NOT NULL, creado_at INTEGER NOT NULL, caduca_at INTEGER NOT NULL, usado_at INTEGER);
  CREATE TABLE inscripciones (persona_id INTEGER PRIMARY KEY, estado TEXT NOT NULL DEFAULT 'pendiente', nombre TEXT NOT NULL, apellido1 TEXT NOT NULL,
    apellido2 TEXT NOT NULL, carrera TEXT NOT NULL, curso TEXT NOT NULL, universidad TEXT NOT NULL, texto TEXT NOT NULL, github TEXT NOT NULL,
    linkedin TEXT NOT NULL, talla TEXT NOT NULL, dieta TEXT NOT NULL, cv_key TEXT NOT NULL, cv_nombre TEXT NOT NULL, foto TEXT NOT NULL);
  CREATE TABLE permisos (id INTEGER PRIMARY KEY, persona_id INTEGER NOT NULL, tipo TEXT NOT NULL, version TEXT NOT NULL);
  INSERT INTO personas VALUES (1, 'Olga', 'staff@example.com');
  INSERT INTO staff VALUES (1, 'organizacion');`;

function base() {
  const sql = new DatabaseSync(":memory:");
  sql.exec(TABLAS);
  const prepare = (q: string) => ({
    bind: (...v: unknown[]) => ({ first: async () => sql.prepare(q).get(...v) ?? null, run: async () => sql.prepare(q).run(...v) }),
  });
  const batch = async (qs: { run: () => Promise<unknown> }[]) => {
    sql.exec("BEGIN");
    try {
      for (const q of qs) await q.run();
      sql.exec("COMMIT");
    } catch (e) {
      sql.exec("ROLLBACK");
      throw e;
    }
  };
  const archivos = new Set<string>();
  const almacen = { put: async (k: string) => void archivos.add(k), delete: async (ks: string[]) => ks.forEach((k) => archivos.delete(k)) };
  return { sql, db: { prepare, batch } as unknown as D1Database, almacen: almacen as unknown as R2Bucket, archivos };
}

const PDF = new File(["%PDF-1.4 prueba"], "cv.pdf");
function formulario(cambios: Record<string, string | File> = {}) {
  const f = new FormData();
  const campos = { nombre: "Ada", apellido1: "Prueba", correo: "Ada@Example.com", carrera: "Física", curso: "2.º", universidad: "UC3M", texto: "Hola", talla: "M", privacidad: "on", conducta: "on", cv: PDF, ...cambios };
  for (const [k, v] of Object.entries(campos)) f.set(k, v);
  return f;
}
const altaDe = async (cambios?: Record<string, string | File>) => {
  const { alta, errores } = await validarAlta(formulario(cambios));
  assert.deepEqual(errores, null);
  return alta!;
};

test("guarda la inscripción con los permisos dados y ninguno más", async () => {
  const b = base();
  assert.equal(await crearInscripcion(b.db, b.almacen, await altaDe({ dieta: "Vegana", permisoDieta: "on" })), true);
  const i = b.sql.prepare("SELECT i.*, p.email FROM inscripciones i JOIN personas p ON p.id = i.persona_id").get();
  assert.equal(i.email, "ada@example.com");
  assert.equal(i.estado, "pendiente");
  assert.equal(i.foto, "iniciales");
  assert.ok(b.archivos.has(i.cv_key));
  assert.deepEqual(b.sql.prepare("SELECT tipo FROM permisos ORDER BY id").all().map((p: { tipo: string }) => p.tipo), ["privacidad", "conducta", "dieta"]);
});

test("un correo repetido no cambia nada ni deja archivos", async () => {
  const b = base();
  await crearInscripcion(b.db, b.almacen, await altaDe());
  assert.equal(await crearInscripcion(b.db, b.almacen, await altaDe({ nombre: "Otra", correo: "ADA@example.com" })), false);
  assert.equal(b.sql.prepare("SELECT nombre FROM inscripciones").get().nombre, "Ada");
  assert.equal(b.archivos.size, 1);
});

test("dos envíos a la vez: una sola inscripción y un solo CV", async () => {
  const b = base();
  const alta = await altaDe();
  const r = await Promise.allSettled([crearInscripcion(b.db, b.almacen, alta), crearInscripcion(b.db, b.almacen, alta)]);
  assert.equal(b.sql.prepare("SELECT COUNT(*) n FROM inscripciones").get().n, 1, JSON.stringify(r));
  assert.equal(b.archivos.size, 1);
});

test("si la base falla no queda ni la persona ni el archivo", async () => {
  const b = base();
  b.sql.exec("DROP TABLE permisos");
  await assert.rejects(crearInscripcion(b.db, b.almacen, await altaDe()));
  assert.equal(b.sql.prepare("SELECT COUNT(*) n FROM personas").get().n, 1);
  assert.equal(b.archivos.size, 0);
});

test("faltas: CV, permisos obligatorios, permiso de dieta y archivos que no son lo que dicen", async () => {
  const claves = async (c: Record<string, string | File>) => Object.keys((await validarAlta(formulario(c))).errores ?? {});
  assert.deepEqual(await claves({ cv: "" }), ["cv"]);
  assert.deepEqual(await claves({ cv: new File(["MZ"], "cv.pdf") }), ["cv"]);
  assert.deepEqual(await claves({ privacidad: "", conducta: "" }), ["privacidad", "conducta"]);
  assert.deepEqual(await claves({ dieta: "Celiaquía" }), ["permisoDieta"]);
  assert.deepEqual(await claves({ foto: "archivo", archivo: new File(["<svg>"], "yo.png") }), ["foto"]);
  assert.deepEqual(await claves({ correo: "ada@" }), ["correo"]);
});

test("enlace: solo se guarda el hash, el staff no recibe y hay un máximo por hora", async () => {
  const b = base();
  await crearInscripcion(b.db, b.almacen, await altaDe());
  const token = await crearEnlace(b.db, "ada@example.com", 1000, 5000);
  const fila = b.sql.prepare("SELECT * FROM enlaces").get();
  assert.notEqual(fila.hash, token);
  assert.equal(fila.caduca_at, 6000);
  assert.equal(await crearEnlace(b.db, "staff@example.com", 1000), null);
  assert.equal(await crearEnlace(b.db, "nadie@example.com", 1000), null);
  for (let n = 0; n < 4; n++) assert.ok(await crearEnlace(b.db, "ada@example.com", 1000, 5000));
  assert.equal(await crearEnlace(b.db, "ada@example.com", 1000, 5000), null);
});
