// @ts-check
/**
 * Spec 2026-12-04-higiene-ejecutable: comprobación de estilo sin dependencias nuevas, cobertura con umbral y paquete
 * con sumas y firma, sin publicar nada. La clave de firma de estas pruebas se genera en una carpeta temporal y se tira.
 */

import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { appendFileSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";

import { revisarTexto, arreglarTexto, revisarProyecto } from "../scripts/estilo.mjs";
import { UMBRAL, argumentosDeCobertura } from "../scripts/cobertura.mjs";
import { preparar, comprobar, versionesDeclaradas } from "../scripts/version-verificable.mjs";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const leer = (/** @type {string} */ r) => readFileSync(join(RAIZ, r), "utf8").replace(/\r\n/g, "\n");
const temporal = (/** @type {string} */ p) => realpathSync(mkdtempSync(join(tmpdir(), p)));
const reglas = (/** @type {{ regla: string }[]} */ h) => h.map((x) => x.regla).sort();

describe("R001: estilo", () => {
  test("CA-001-01: cada regla salta con su archivo y su línea", () => {
    const malo = "﻿var a = 1;  \ndebugger;\nconst o = { x: 1, x: 2 };\ntest.only(\"x\", () => {});\n\tconst b = 2;\nconst c = 3;";
    const h = revisarTexto("a.js", malo);
    assert.deepEqual(reglas(h), ["clave-repetida", "debugger", "marca-de-orden", "solo-una-prueba", "espacio-final", "sin-salto-final", "tabulador", "var"].sort());
    assert.equal(h.find((x) => x.regla === "debugger")?.linea, 2);
    assert.deepEqual(reglas(revisarTexto("b.js", "const = ;\n")), ["sintaxis"]);
    assert.deepEqual(reglas(revisarTexto("c.json", "{,}\n")), ["json"]);
    assert.deepEqual(reglas(revisarTexto("d.js", "<<<<<<< HEAD\nconst a = 1;\n>>>>>>> rama\n")).filter((r) => r === "conflicto").length, 2);
    assert.deepEqual(revisarTexto("bien.js", "const a = 1;\r\nexport { a };\r\n"), []);
  });

  test("CA-001-01: el árbol actual no tiene hallazgos y la orden sale con 0", { timeout: 200_000 }, () => {
    assert.deepEqual(revisarProyecto(RAIZ), []);
  });

  test("CA-001-01: la orden sale con 1 y nombra archivo, línea y regla", () => {
    const dir = temporal("estilo-");
    writeFileSync(join(dir, "a.js"), "var a = 1;\n");
    const r = spawnSync(process.execPath, [join(RAIZ, "scripts", "estilo.mjs"), "--raiz", dir], { encoding: "utf8", timeout: 60_000 });
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.match(r.stdout, /a\.js:1: var/);
  });

  test("CA-001-02: arreglar toca solo blancos, salto final y marca, y conserva el fin de línea", () => {
    assert.equal(arreglarTexto("﻿var a = 1;  \r\ndebugger;"), "var a = 1;\r\ndebugger;\r\n");
    assert.equal(arreglarTexto("const a = `x`;\t\n"), "const a = `x`;\n");
  });

  test("CA-001-03: configuración de editor", () => {
    const t = leer(".editorconfig");
    for (const l of ["root = true", "charset = utf-8", "insert_final_newline = true", "trim_trailing_whitespace = true", "indent_style = space"]) assert.ok(t.includes(l), l);
    assert.doesNotMatch(t, /^end_of_line/m);
  });

  test("CA-001-04: sin dependencias nuevas y con el ADR aceptado solo si dice quién lo aceptó", () => {
    const p = JSON.parse(leer("package.json"));
    // Subconjunto y no igualdad: pasar una dependencia a opcional (o quitarla) no es añadir ninguna
    const conocidas = ["@anthropic-ai/sdk", "acorn", "@types/node", "typescript"];
    const declaradas = Object.keys({ ...p.dependencies, ...p.optionalDependencies, ...p.devDependencies, ...p.peerDependencies });
    assert.deepEqual(declaradas.filter((d) => !conocidas.includes(d)), []);
    const adr = readdirSync(join(RAIZ, ".sdd", "arquitectura")).find((f) => f.startsWith("ADR-60-"));
    assert.ok(adr, "falta el ADR-60");
    const decision = leer(`.sdd/arquitectura/${adr}`);
    // El dueño lo aceptó el 2026-12-03: un ADR aceptado tiene que decir quién lo hizo
    assert.match(decision, /^> Estado: aceptada\b/m);
    assert.match(decision, /^> Aceptada por el dueño\b.*2026-12-03/m);
    assert.equal(p.scripts.estilo, "node scripts/estilo.mjs");
  });
});

describe("R002: cobertura", () => {
  test("CA-002-02: el umbral de la orden es el publicado", () => {
    const t = leer("docs/COBERTURA.md");
    const fila = (/** @type {string} */ n) => Number(new RegExp(`^\\| ${n} \\|[^|]*\\| (\\d+) % \\|`, "m").exec(t)?.[1]);
    assert.deepEqual(UMBRAL, { lineas: fila("Líneas"), ramas: fila("Ramas"), funciones: fila("Funciones") });
    assert.deepEqual(argumentosDeCobertura(UMBRAL), ["--experimental-test-coverage", `--test-coverage-lines=${UMBRAL.lineas}`, `--test-coverage-branches=${UMBRAL.ramas}`, `--test-coverage-functions=${UMBRAL.funciones}`]);
  });

  test("CA-002-01: sale con error si no se alcanza y con 0 si se alcanza", { timeout: 200_000 }, () => {
    const dir = temporal("cobertura-");
    writeFileSync(join(dir, "m.mjs"), "export function usada() { return 1; }\nexport function sinUsar(a) {\n  if (a) {\n    return 2;\n  }\n  return 3;\n}\n");
    writeFileSync(join(dir, "m.test.mjs"), "import { test } from 'node:test';\nimport { usada } from './m.mjs';\ntest('x', () => { usada(); });\n");
    const correr = (/** @type {string[]} */ extra) => {
      const env = { ...process.env };
      delete env.NODE_TEST_CONTEXT;
      return spawnSync(process.execPath, [join(RAIZ, "scripts", "cobertura.mjs"), ...extra, "--", "m.test.mjs"], { cwd: dir, env, encoding: "utf8", timeout: 90_000 });
    };
    const mal = correr([]);
    // Un Node sin umbrales de cobertura (el 20, visto al correr la suite en `node:20`): la orden lo dice y sale con 2, que es su
    // contrato para ese caso (no mide sin umbral en su lugar). Ahí se comprueba eso y no hay más que medir.
    if (spawnSync(process.execPath, ["--test-coverage-lines=1", "-e", ""], { encoding: "utf8" }).status !== 0) {
      assert.equal(mal.status, 2, mal.stdout + mal.stderr);
      assert.match(mal.stderr, /no admite umbrales de cobertura/);
      return;
    }
    assert.equal(mal.status, 1, mal.stdout + mal.stderr);
    const bien = correr(["--umbral", "1,1,1"]);
    assert.equal(bien.status, 0, bien.stdout + bien.stderr);
  });
});

describe("R003: paquete verificable", () => {
  const salida = temporal("version-");
  /** @type {{ paquete: string }} */ let hecho;

  test("CA-003-01: deja el paquete, las sumas y el manifiesto", { timeout: 200_000 }, () => {
    hecho = preparar({ raiz: RAIZ, salida });
    for (const f of [hecho.paquete, "SUMAS.sha256", "manifiesto.json"]) assert.ok(existsSync(join(salida, f)), f);
    const m = JSON.parse(readFileSync(join(salida, "manifiesto.json"), "utf8"));
    assert.equal(m.version, JSON.parse(leer("package.json")).version);
    // Sin repositorio (la copia que se prueba en Linux sale de `git archive`) no hay confirmación que anotar
    if (spawnSync("git", ["rev-parse", "HEAD"], { cwd: RAIZ }).status === 0) assert.match(m.confirmacion, /^[0-9a-f]{40}$/);
    else assert.equal(m.confirmacion, null);
    assert.equal(typeof m.conCambiosSinConfirmar, "boolean");
    const r = comprobar({ carpeta: salida });
    assert.equal(r.ok, true, r.motivos.join("; "));
    assert.equal(r.firma, "ausente");
    assert.equal(comprobar({ carpeta: salida, exigirFirma: true }).ok, false);
  });

  test("CA-003-02: detecta un paquete alterado", () => {
    const copia = temporal("version-alterada-");
    cpSync(salida, copia, { recursive: true });
    appendFileSync(join(copia, hecho.paquete), "x");
    const r = comprobar({ carpeta: copia });
    assert.equal(r.ok, false);
    assert.match(r.motivos.join(" "), /suma/i);
  });

  const hayFirmador = spawnSync("ssh-keygen", ["-?"], { encoding: "utf8" }).error === undefined;
  test("CA-003-03: comprueba una firma de un firmante autorizado", { skip: !hayFirmador && "sin ssh-keygen", timeout: 100_000 }, () => {
    const claves = temporal("claves-de-usar-y-tirar-");
    const clave = join(claves, "clave");
    const orden = (/** @type {string[]} */ a) => { const r = spawnSync("ssh-keygen", a, { encoding: "utf8", timeout: 60_000 }); assert.equal(r.status, 0, r.stderr); };
    orden(["-q", "-t", "ed25519", "-N", "", "-C", "prueba", "-f", clave]);
    orden(["-Y", "sign", "-q", "-f", clave, "-n", "file", join(salida, "SUMAS.sha256")]);
    const firmantes = join(claves, "firmantes");
    writeFileSync(firmantes, `prueba@ejemplo.test ${readFileSync(`${clave}.pub`, "utf8")}`);
    const bien = comprobar({ carpeta: salida, firmantes, identidad: "prueba@ejemplo.test", exigirFirma: true });
    assert.equal(bien.ok, true, bien.motivos.join("; "));
    assert.equal(bien.firma, "valida");
    const otro = join(claves, "otros");
    mkdirSync(otro);
    orden(["-q", "-t", "ed25519", "-N", "", "-C", "otro", "-f", join(otro, "clave")]);
    writeFileSync(firmantes, `prueba@ejemplo.test ${readFileSync(join(otro, "clave.pub"), "utf8")}`);
    const mal = comprobar({ carpeta: salida, firmantes, identidad: "prueba@ejemplo.test", exigirFirma: true });
    assert.equal(mal.ok, false);
    assert.equal(mal.firma, "invalida");
  });

  test("CA-003-04: las versiones declaradas coinciden; si no, preparar falla", () => {
    const v = versionesDeclaradas(RAIZ);
    assert.ok(v.length >= 3);
    assert.equal(new Set(v.map((x) => x.version)).size, 1, JSON.stringify(v));
    const dir = temporal("version-distinta-");
    mkdirSync(join(dir, ".claude-plugin"));
    writeFileSync(join(dir, "package.json"), JSON.stringify({ name: "x", version: "1.0.0" }));
    writeFileSync(join(dir, ".claude-plugin", "plugin.json"), JSON.stringify({ name: "x", version: "1.0.1" }));
    assert.throws(() => preparar({ raiz: dir, salida: temporal("version-salida-") }), /versi/i);
  });
});
