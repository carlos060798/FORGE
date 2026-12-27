// @ts-check
/**
 * E6-04: relevo verificable. Otro agente comprueba qué se aprobó, si sigue vigente y qué se verificó; la evidencia anota
 * anfitrión y ejecutor. No sustituye a la sesión real que pide la ficha: aquí los anfitriones son variables de entorno.
 */
import "./helpers-sin-residuos.js";
import { test, describe, after } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

import { quienEjecuta } from "../core/evidencia/ejecutor.js";
import { informeDeEntrega } from "../core/evidencia/entrega.js";
import { comprobarEvidencia } from "../core/evidencia/cadena.js";
import { registrarVerificacion } from "../core/verificar/registro.js";
import { crearResultado } from "../core/verificar/resultado.js";
import { hashDeArchivo, registrarAprobacion } from "../core/aprobaciones-identidad.js";

/** @type {string[]} */ const creadas = [];
after(() => { for (const d of creadas) rmSync(d, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); });
const temporal = () => { const d = realpathSync(mkdtempSync(join(tmpdir(), "fragua-e604-"))); creadas.push(d); return d; };

/** Proyecto con la especificación aprobada de verdad (lo que deja `fragua aprobar spec` en la máquina del primero). */
function proyecto() {
  const dir = temporal(), home = temporal();
  const spec = join(dir, ".sdd", "especificaciones", "s1", "spec.md");
  mkdirSync(dirname(spec), { recursive: true });
  writeFileSync(spec, "# spec\n");
  writeFileSync(join(dir, ".sdd", "estado.json"), JSON.stringify({ schemaVersion: "1.0", pipeline_step: "code", spec_activa: "s1", spec_aprobado: true }));
  registrarAprobacion(dir, { tipo: "spec", id: "s1", artefacto: ".sdd/especificaciones/s1/spec.md", sha256: hashDeArchivo(dir, spec) ?? "", quien: { email: "dueno@ejemplo.test", nombre: "Persona", usuarioSO: "dueno" } }, { env: { FORGE_HOME: home } });
  return { dir, home, spec };
}
const PASA = { veredicto: /** @type {const} */ ("pasa"), codigoPruebas: 0, comando: "npm test", lenguaje: "javascript", imagen: "imagen-de-prueba:1" };
/** @param {{ dir: string, home: string }} p @param {Record<string, string>} env */
function verificar(p, env) {
  const r = registrarVerificacion(p.dir, crearResultado(/** @type {any} */ (PASA)), { env: { FORGE_HOME: p.home, ...env } });
  assert.equal(r.ok, true, JSON.stringify(r));
}

describe("E6-04: quién ejecuta", () => {
  test("se anota lo que dice el entorno y no se inventa una persona", () => {
    assert.deepEqual(quienEjecuta({ CLAUDECODE: "1" }), { anfitrion: "claude", ejecutor: "agente" });
    assert.deepEqual(quienEjecuta({ FRAGUA_ANFITRION: "codex" }), { anfitrion: "codex", ejecutor: "agente" });
    assert.deepEqual(quienEjecuta({ CI: "true" }), { anfitrion: null, ejecutor: "ci" });
    assert.deepEqual(quienEjecuta({}), { anfitrion: null, ejecutor: "sin_dato" });
    assert.equal(quienEjecuta({ FRAGUA_ANFITRION: "otra cosa\n<x>" }).anfitrion, null);
  });
});

describe("E6-04: el relevo", () => {
  test("la cadena sigue íntegra y el informe nombra a los dos, con lo aprobado vigente", () => {
    const p = proyecto();
    verificar(p, { CLAUDECODE: "1" });
    verificar(p, { FRAGUA_ANFITRION: "codex" });
    assert.equal(comprobarEvidencia(p.dir, { env: { FORGE_HOME: p.home } }).ok, true);
    const e = /** @type {any} */ (informeDeEntrega(p.dir, { env: { FORGE_HOME: p.home } }));
    assert.equal(e.ok, true);
    assert.deepEqual(e.anfitriones, ["claude", "codex"]);
    assert.match(e.texto, /claude.*codex/);
    assert.equal(e.vigente, true);
    assert.equal(e.codigoSalida, 0);
  });

  test("si la especificación cambia entre medias, el que llega lo ve y no sale bien", () => {
    const p = proyecto();
    verificar(p, { CLAUDECODE: "1" });
    writeFileSync(p.spec, "# spec cambiada\n");
    const e = /** @type {any} */ (informeDeEntrega(p.dir, { env: { FORGE_HOME: p.home } }));
    assert.equal(e.vigente, false);
    assert.equal(e.codigoSalida, 1);
    assert.ok(e.impedimentos.some((/** @type {any} */ i) => i.clave === "vigencia"));
    assert.match(e.texto, /ha cambiado desde esta verificación/);
  });

  test("en otra máquina, sin la clave, se comprueba lo mismo y se dice que la firma no", () => {
    const p = proyecto();
    verificar(p, { CLAUDECODE: "1" });
    const e = /** @type {any} */ (informeDeEntrega(p.dir, { env: { FORGE_HOME: join(temporal(), "vacio") } }));
    assert.equal(e.ok, true);
    assert.equal(e.vigente, true);
    assert.equal(e.cadena.nivel, "firmas_no_verificables");
  });
});
