// @ts-check
/**
 * DF-01 (plan 310): con una idea que tiene pantalla, brief, flujos e index.html existen antes de spec.md; sin pantalla,
 * solo flujos. `/sdd.diseñar` funciona sin IR (la ruta guiada no instala `/sdd.interpretar`) y sin estado previo, y su
 * siguiente paso es la especificación, no construir.
 */
import { test, describe, after } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { leer } from "./d1-ayudas.js";

const lf = (/** @type {string[]} */ ...r) => leer(...r).replace(/\r\n/g, "\n");
const forge = () => lf("commands", "forge.md");
const disenar = () => lf("commands", "sdd.diseñar.md");
const creadas = [];
after(() => { for (const d of creadas) rmSync(d, { recursive: true, force: true, maxRetries: 3 }); });

describe("DF-01: la ruta guiada pasa por diseño", () => {
  test("forge: con pantalla deja brief, flujos e index.html antes de spec.md; sin pantalla, solo flujos", () => {
    const t = forge(), i = t.indexOf("### El paso de diseño");
    assert.ok(i >= 0, "falta el apartado");
    const s = t.slice(i, t.indexOf("\n## ", i));
    assert.match(s, /con pantalla[\s\S]*brief\.md[\s\S]*flujos\.md[\s\S]*index\.html[\s\S]*antes de `spec\.md`/i);
    assert.match(s, /sin pantalla[^\n]*solo[^\n]*flujos\.md/i);
    assert.match(s, /Antes de construir te voy a enseñar cómo se verá/);
  });

  test("diseñar: sin IR sigue con la idea, no manda a construir y su siguiente paso es la especificación", () => {
    const t = disenar();
    assert.match(t, /\.sdd\/idea\.md/);
    assert.doesNotMatch(t, /\/sdd\.construir/);
    assert.match(t.slice(t.indexOf("## SIGUIENTE PASO")), /\/sdd\.especificar/);
    assert.match(t, /sin pantalla[^\n]*solo[^\n]*flujos/i);
  });

  test("el bloque de entrada de diseñar no se detiene sin IR cuando hay idea", (t) => {
    const bash = process.platform === "win32" ? "C:/Program Files/Git/bin/bash.exe" : "bash";
    const bloque = /## PASO 1[^\n]*\n\n```bash\n([\s\S]*?)\n```/.exec(disenar());
    assert.ok(bloque, "sin bloque");
    const d = mkdtempSync(join(tmpdir(), "fragua-df01-"));
    creadas.push(d);
    mkdirSync(join(d, ".sdd"), { recursive: true });
    writeFileSync(join(d, ".sdd", "idea.md"), "una app de notas\n");
    const r = spawnSync(bash, ["-c", bloque[1]], { cwd: d, encoding: "utf8" });
    if (r.error) return t.skip("no hay bash en este equipo");
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /idea\.md/);
  });

  test("la anotación del diseño no falla sin estado.json", () => {
    const m = /Actualizar `\.sdd\/estado\.json`:\n\n```bash\nnode -e "\n([\s\S]*?)\n"\n```/.exec(disenar());
    assert.ok(m, "sin bloque");
    const d = mkdtempSync(join(tmpdir(), "fragua-df01e-"));
    creadas.push(d);
    mkdirSync(join(d, ".sdd"), { recursive: true });
    const r = spawnSync(process.execPath, ["-e", m[1]], { cwd: d, encoding: "utf8" });
    assert.equal(r.status, 0, r.stderr);
    assert.equal(JSON.parse(readFileSync(join(d, ".sdd", "estado.json"), "utf8")).product_design_aprobado, false);
  });

  test("especificar avisa en una línea si hay pantalla sin diseño", () => {
    assert.match(lf("commands", "sdd.especificar.md"), /pantalla[^\n]*sin diseño[^\n]*una (sola )?(línea|frase)/i);
  });
});
