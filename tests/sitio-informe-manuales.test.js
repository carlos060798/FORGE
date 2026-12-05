// @ts-check
/**
 * Spec 2026-11-29-camino-ligero-sitio-estatico, RF-003, RF-004 y RF-006: el informe declara su nivel y su falta de
 * aprobación, separa lo automático de lo humano, las casillas caducan con el contenido y nunca dicen «verificado».
 */
import { test, describe, afterEach } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, readFileSync, existsSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { comprobarSitio } from "../core/sitio/comprobar.js";
import { construirInforme, textoDelInforme, registrarInforme } from "../core/sitio/informe.js";
import { CASILLAS_POR_DEFECTO, crearPruebasManuales, leerPruebasManuales, marcarCasilla } from "../core/sitio/manuales.js";
import { copiaDeSeguridad } from "../core/sitio/copia.js";

const BUENA = '<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Hola</title></head><body><p>hola</p></body></html>\n';
/** @type {string[]} */ const creadas = [];
afterEach(() => { for (const d of creadas.splice(0)) rmSync(d, { recursive: true, force: true }); });
/** @param {Record<string, string|Buffer>} archivos */
function proyecto(archivos = { "index.html": BUENA }) {
  const d = mkdtempSync(join(tmpdir(), "fragua-inf-"));
  creadas.push(d);
  for (const [n, c] of Object.entries(archivos)) { mkdirSync(dirname(join(d, n)), { recursive: true }); writeFileSync(join(d, n), c); }
  return d;
}
const AHORA = () => new Date("2026-11-29T15:00:00.000Z");

describe("informe del sitio (RF-003)", () => {
  test("CA-003-01 y CA-003-02: sin errores el veredicto es pasa, con nivel manual-local y nunca aislado", () => {
    const d = proyecto();
    const comprobado = comprobarSitio(d, {});
    const inf = construirInforme({ comprobado, manuales: leerPruebasManuales(d, comprobado.huella), ahora: AHORA });
    assert.equal(inf.veredicto, "pasa");
    assert.equal(inf.codigoSalida, 0);
    assert.equal(inf.nivel, "manual-local");
    assert.doesNotMatch(JSON.stringify(inf), /"aislado"/);
  });

  test("CA-003-01: un error da falla y una comprobación incompleta tampoco da pasa", () => {
    const d = proyecto({ "index.html": BUENA.replace("<p>", '<a href="roto.html">x</a><p>') });
    const c = comprobarSitio(d, {});
    const inf = construirInforme({ comprobado: c, manuales: leerPruebasManuales(d, c.huella), ahora: AHORA });
    assert.equal(inf.veredicto, "falla");
    assert.equal(inf.codigoSalida, 1);
    const incompleto = { ...comprobarSitio(proyecto(), {}), incompleto: true };
    const inf2 = construirInforme({ comprobado: incompleto, manuales: leerPruebasManuales(d, "x"), ahora: AHORA });
    assert.notEqual(inf2.veredicto, "pasa");
  });

  test("CA-003-03: el informe declara que no tiene aprobación verificable, en el formato y en el texto", () => {
    const d = proyecto();
    const c = comprobarSitio(d, {});
    const inf = construirInforme({ comprobado: c, manuales: leerPruebasManuales(d, c.huella), ahora: AHORA });
    assert.match(String(inf.aprobacion), /sin aprobaci[oó]n verificable/i);
    assert.match(textoDelInforme(inf), /sin aprobaci[oó]n verificable/i);
  });

  test("CA-003-04: el texto separa «comprobado automáticamente», «revisado por la persona» y «pendiente»", () => {
    const d = proyecto();
    const c = comprobarSitio(d, {});
    const t = textoDelInforme(construirInforme({ comprobado: c, manuales: leerPruebasManuales(d, c.huella), ahora: AHORA }));
    assert.match(t, /comprobado autom[aá]ticamente/i);
    assert.match(t, /revisado por la persona/i);
    assert.match(t, /pendiente/i);
  });

  test("CA-004-05: el informe nunca usa «verificado» para una casilla manual", () => {
    const d = proyecto();
    crearPruebasManuales(d);
    const c = comprobarSitio(d, {});
    marcarCasilla(d, { id: CASILLAS_POR_DEFECTO[0].id, respuesta: "si", quien: "Ana", huella: c.huella, ahora: AHORA });
    const inf = construirInforme({ comprobado: c, manuales: leerPruebasManuales(d, c.huella), ahora: AHORA });
    const t = textoDelInforme(inf);
    assert.doesNotMatch(t, /verificad[oa]s?\b/i);
    assert.match(t, /confirmad[oa] por la persona \(sin firma\)/i);
    assert.doesNotMatch(JSON.stringify(inf), /verificad[oa]/i);
  });

  test("CA-003-05: con revisión pendiente el informe lo dice y el estado global no es «listo»", () => {
    const d = proyecto();
    crearPruebasManuales(d);
    const c = comprobarSitio(d, {});
    const inf = construirInforme({ comprobado: c, manuales: leerPruebasManuales(d, c.huella), ahora: AHORA });
    assert.equal(inf.veredicto, "pasa");
    assert.ok(inf.revisionHumana.pendientes > 0);
    assert.notEqual(inf.estadoGlobal, "listo");
    assert.equal(inf.estadoGlobal, "pendiente_de_revision_humana");
  });

  test("CA-003-06: un texto con un secreto no sale en el informe", () => {
    const valor = "sk-abcdefghijklmnopqrstuvwxyz0123456789";
    const d = proyecto({ "index.html": BUENA, [`${valor}.txt`]: "x" });
    const c = comprobarSitio(d, {});
    const inf = construirInforme({ comprobado: c, manuales: leerPruebasManuales(d, c.huella), ahora: AHORA });
    assert.ok(!JSON.stringify(inf).includes(valor));
    assert.ok(!textoDelInforme(inf).includes(valor));
  });

  test("CA-003-07: registrar guarda el informe con su huella, sin sobrescribir, y lo dice no firmado", () => {
    const d = proyecto();
    const c = comprobarSitio(d, {});
    const inf = construirInforme({ comprobado: c, manuales: leerPruebasManuales(d, c.huella), ahora: AHORA });
    const r1 = registrarInforme(d, inf);
    assert.equal(r1.ok, true);
    if (!r1.ok) return;
    assert.match(r1.archivo, /^\.sdd\/sitio\/informes\//);
    assert.match(r1.sha256, /^[0-9a-f]{64}$/);
    const guardado = JSON.parse(readFileSync(join(d, r1.archivo), "utf8"));
    assert.equal(guardado.nivel, "manual-local");
    assert.match(String(guardado.huellaDelInforme?.nota ?? guardado.nota ?? JSON.stringify(guardado)), /no es una firma/i);
    const r2 = registrarInforme(d, inf);
    assert.equal(r2.ok, true);
    if (r2.ok) assert.notEqual(r2.archivo, r1.archivo);
    assert.equal(readdirSync(join(d, ".sdd", "sitio", "informes")).length, 2);
  });

  test("CA-003-02: el informe del sitio no entra en la carpeta ni en la cadena de verificaciones aisladas", () => {
    const d = proyecto();
    const c = comprobarSitio(d, {});
    registrarInforme(d, construirInforme({ comprobado: c, manuales: leerPruebasManuales(d, c.huella), ahora: AHORA }));
    assert.equal(existsSync(join(d, ".sdd", "verificaciones")), false);
    assert.equal(existsSync(join(d, ".sdd", "events.jsonl")), false);
  });
});

describe("pruebas manuales atadas al contenido (RF-004)", () => {
  test("CA-004-01: la lista por defecto tiene las casillas esperadas, se crea y no se sobrescribe", () => {
    const ids = CASILLAS_POR_DEFECTO.map((c) => c.id);
    assert.ok(ids.length >= 5);
    assert.equal(new Set(ids).size, ids.length);
    const d = proyecto();
    const a = crearPruebasManuales(d);
    assert.equal(a.creado, true);
    const ruta = join(d, ".sdd", "sitio", "pruebas-manuales.json");
    assert.ok(existsSync(ruta));
    const antes = readFileSync(ruta, "utf8");
    const b = crearPruebasManuales(d);
    assert.equal(b.creado, false);
    assert.equal(readFileSync(ruta, "utf8"), antes);
  });

  test("CA-004-02: una casilla guarda respuesta, quién, cuándo y la huella del contenido revisado", () => {
    const d = proyecto();
    crearPruebasManuales(d);
    const c = comprobarSitio(d, {});
    const id = CASILLAS_POR_DEFECTO[0].id;
    assert.deepEqual(marcarCasilla(d, { id, respuesta: "si", quien: "Ana Pérez", huella: c.huella, ahora: AHORA }), { ok: true });
    const guardado = JSON.parse(readFileSync(join(d, ".sdd", "sitio", "pruebas-manuales.json"), "utf8"));
    const casilla = guardado.casillas.find((/** @type {any} */ x) => x.id === id);
    assert.equal(casilla.respuesta, "si");
    assert.equal(casilla.quien, "Ana Pérez");
    assert.equal(casilla.cuando, "2026-11-29T15:00:00.000Z");
    assert.equal(casilla.sha256, c.huella);
    const leidas = leerPruebasManuales(d, c.huella);
    assert.equal(leidas.casillas.find((x) => x.id === id)?.estado, "confirmada");
  });

  test("una respuesta «no» queda como rechazada, y una casilla desconocida o sin nombre se rechaza", () => {
    const d = proyecto();
    crearPruebasManuales(d);
    const c = comprobarSitio(d, {});
    const id = CASILLAS_POR_DEFECTO[1].id;
    assert.equal(marcarCasilla(d, { id, respuesta: "no", quien: "Ana", huella: c.huella, ahora: AHORA }).ok, true);
    assert.equal(leerPruebasManuales(d, c.huella).casillas.find((x) => x.id === id)?.estado, "rechazada");
    assert.equal(marcarCasilla(d, { id: "no-existe", respuesta: "si", quien: "Ana", huella: c.huella, ahora: AHORA }).ok, false);
    assert.equal(marcarCasilla(d, { id, respuesta: "si", quien: "  ", huella: c.huella, ahora: AHORA }).ok, false);
    assert.equal(marcarCasilla(d, { id, respuesta: "quizá", quien: "Ana", huella: c.huella, ahora: AHORA }).ok, false);
  });

  test("CA-004-03: una casilla caduca si el contenido del sitio cambia: pendiente por caducidad, nunca confirmada", () => {
    const d = proyecto();
    crearPruebasManuales(d);
    const c = comprobarSitio(d, {});
    const id = CASILLAS_POR_DEFECTO[0].id;
    marcarCasilla(d, { id, respuesta: "si", quien: "Ana", huella: c.huella, ahora: AHORA });
    writeFileSync(join(d, "index.html"), BUENA + "<!-- editado -->");
    const nuevo = comprobarSitio(d, {});
    const l = leerPruebasManuales(d, nuevo.huella);
    assert.equal(l.casillas.find((x) => x.id === id)?.estado, "caducada");
    const inf = construirInforme({ comprobado: nuevo, manuales: l, ahora: AHORA });
    assert.equal(inf.revisionHumana.caducadas, 1);
    assert.equal(inf.revisionHumana.confirmadas, 0);
  });

  test("CA-004-06: un archivo ilegible o con formato desconocido se trata como todo pendiente y avisa", () => {
    const d = proyecto();
    mkdirSync(join(d, ".sdd", "sitio"), { recursive: true });
    const ruta = join(d, ".sdd", "sitio", "pruebas-manuales.json");
    for (const contenido of ["{no es json", JSON.stringify({ formato: 99, casillas: [{ id: CASILLAS_POR_DEFECTO[0].id, respuesta: "si", quien: "x", cuando: "y", sha256: "z" }] })]) {
      writeFileSync(ruta, contenido);
      const l = leerPruebasManuales(d, "z");
      assert.ok(l.aviso && l.aviso.length > 0);
      assert.ok(l.casillas.every((c) => c.estado === "pendiente"), JSON.stringify(l.casillas));
    }
  });

  test("sin archivo de pruebas manuales todas las casillas por defecto figuran pendientes", () => {
    const d = proyecto();
    const l = leerPruebasManuales(d, "abc");
    assert.equal(l.casillas.length, CASILLAS_POR_DEFECTO.length);
    assert.ok(l.casillas.every((c) => c.estado === "pendiente"));
  });
});

describe("copia de seguridad (RF-006)", () => {
  test("CA-006-01: copia el sitio a una carpeta propia sin sobrescribir ni copiar lo que no es del sitio", () => {
    const d = proyecto({ "index.html": BUENA, "img/a.png": Buffer.alloc(5), ".sdd/estado.json": "{}", "node_modules/x/i.js": "1" });
    const r1 = copiaDeSeguridad(d, { ahora: AHORA });
    assert.equal(r1.ok, true);
    if (!r1.ok) return;
    assert.match(r1.carpeta, /^\.sdd\/sitio\/copias\//);
    assert.ok(existsSync(join(d, r1.carpeta, "index.html")));
    assert.ok(existsSync(join(d, r1.carpeta, "img", "a.png")));
    assert.equal(existsSync(join(d, r1.carpeta, ".sdd")), false);
    assert.equal(existsSync(join(d, r1.carpeta, "node_modules")), false);
    const r2 = copiaDeSeguridad(d, { ahora: AHORA });
    assert.equal(r2.ok, true);
    if (r2.ok) assert.notEqual(r2.carpeta, r1.carpeta);
  });

  test("una copia no se hace de una carpeta fuera del proyecto", () => {
    const d = proyecto();
    const r = copiaDeSeguridad(d, { sitio: "..", ahora: AHORA });
    assert.equal(r.ok, false);
  });
});
