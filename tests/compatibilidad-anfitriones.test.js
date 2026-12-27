// @ts-check
/**
 * E2-14 (plan Fragua 2.0): la tabla de compatibilidad sale de casos ejecutados y, por anfitrión, o hay una sesión real
 * registrada en docs/uso-real/ o los textos dicen «experimental». Los casos son simulaciones: la herramienta no interviene.
 */
import "./helpers-sin-residuos.js";
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { CLAVES_HERRAMIENTA } from "../core/enrutador/perfiles.js";
import { ANFITRIONES_PROBABLES } from "../core/instalacion/prueba-guardian.js";
import { DOCUMENTO, bloqueDe, ejecutarCasos, sesionesReales, tabla } from "../scripts/compatibilidad-anfitriones.mjs";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const leer = (/** @type {string} */ r) => readFileSync(join(RAIZ, r), "utf8").replace(/\r\n/g, "\n");

describe("E2-14: compatibilidad por anfitrión", () => {
  test("la tabla publicada es la que sale hoy de los casos ejecutados y de la evidencia", { timeout: 600_000 }, async () => {
    const casos = await ejecutarCasos();
    for (const a of ANFITRIONES_PROBABLES) assert.ok(casos[a].total > 0 && casos[a].bien === casos[a].total, `${a}: ${JSON.stringify(casos[a])}`);
    assert.equal(bloqueDe(leer(DOCUMENTO)), tabla(casos, sesionesReales(RAIZ)), "node scripts/compatibilidad-anfitriones.mjs");
  });

  test("sin archivo de sesión real, la fila del anfitrión dice «experimental»; con él, lo cita", () => {
    const casos = Object.fromEntries(CLAVES_HERRAMIENTA.map((c) => [c, { bien: 0, total: 0 }]));
    const sin = tabla(casos, {}).split("\n").filter((l) => l.startsWith("| `"));
    assert.equal(sin.length, CLAVES_HERRAMIENTA.length);
    for (const l of sin) assert.match(l, /Experimental/);
    const con = tabla(casos, { codex: ["docs/uso-real/2026-01-01-x.md"] }).split("\n").find((l) => l.startsWith("| `codex`")) ?? "";
    assert.doesNotMatch(con, /Experimental/);
    assert.match(con, /uso-real\/2026-01-01-x\.md/);
  });

  test("solo cuenta como sesión real un registro de docs/uso-real/ que nombre al anfitrión; la plantilla no", () => {
    const d = realpathSync(mkdtempSync(join(tmpdir(), "fragua-e214-")));
    mkdirSync(join(d, "docs", "uso-real"), { recursive: true });
    writeFileSync(join(d, "docs", "uso-real", "PLANTILLA.md"), "| Anfitrión | claude |\n");
    writeFileSync(join(d, "docs", "uso-real", "2026-01-01-x.md"), "| Anfitrión | codex |\r\n");
    writeFileSync(join(d, "docs", "uso-real", "2026-01-02-y.md"), "sin anotar\n");
    assert.deepEqual(sesionesReales(d), { codex: ["docs/uso-real/2026-01-01-x.md"] });
    assert.match(leer("docs/uso-real/PLANTILLA.md"), /^\| Anfitrión \|/m);
  });

  test("mientras algún anfitrión no tenga sesión, los textos de compatibilidad dicen que es experimental", () => {
    const sesiones = sesionesReales(RAIZ);
    if (CLAVES_HERRAMIENTA.every((c) => sesiones[c])) return;
    for (const f of ["README.md", DOCUMENTO, "docs/ANFITRIONES.md"]) assert.match(leer(f), /experimental/i, f);
    if (!sesiones.claude && !sesiones.codex) {
      for (const f of [DOCUMENTO, "docs/ANFITRIONES.md"]) {
        assert.match(leer(f).split("\n").find((l) => l.startsWith("> **Estado")) ?? "", /también las dos objetivo, son experimentales/, f);
      }
    }
  });
});
