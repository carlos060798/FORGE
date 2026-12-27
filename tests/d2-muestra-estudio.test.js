// @ts-check
/**
 * La muestra del estudio de diseño (consenso 340) como caso fijo del comprobador (crítica 531, M11).
 * Justificación de cada cambio respecto a la original: docs/diseno/estudio.md, «La muestra del estudio como caso fijo».
 */
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, copyFileSync, rmSync, readFileSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { comprobarDiseno } from "../core/diseno/comprobar.js";
import { comprobarListaNegra } from "../core/diseno/lista-negra.js";

const MUESTRA = join(dirname(fileURLToPath(import.meta.url)), "fixtures", "d2", "estudio", "muestra.html");

async function comprobar(/** @type {(s: string) => string} */ cambiar = (s) => s) {
  const raiz = mkdtempSync(join(tmpdir(), "fragua-d2-muestra-"));
  try {
    const dir = join(raiz, ".sdd", "diseno", "pantallas");
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, "muestra.html"), cambiar(readFileSync(MUESTRA, "utf8")));
    return await comprobarDiseno({ raiz, objetivo: "pantallas" });
  } finally { rmSync(raiz, { recursive: true, force: true }); }
}

describe("la muestra del estudio pasa el comprobador", () => {
  test("sin errores ni avisos; solo queda lo que no se puede medir sin navegador", async () => {
    const r = await comprobar();
    assert.deepEqual(r.hallazgos.filter((x) => x.gravedad !== "sin-comprobar"), [], JSON.stringify(r.hallazgos, null, 1));
  });
  test("y el comprobador sigue mirando: sin la marca de error o con un texto flojo, falla", async () => {
    const a = await comprobar((s) => s.replaceAll(' data-estado="error"', ""));
    assert.ok(a.hallazgos.some((x) => x.codigo === "DIS-M7-error"));
    const b = await comprobar((s) => s.replace(".C .sub{text-align:center;color:#8FA3B8", ".C .sub{text-align:center;color:#33405A"));
    assert.ok(b.hallazgos.some((x) => x.codigo === "DIS-M2-par"), JSON.stringify(b.hallazgos));
  });
  test("un marco de dispositivo no es una tarjeta; dos tarjetas anidadas sí, aunque vayan dentro del marco", () => {
    const css = ".m{border:8px solid #111;border-radius:26px} .v{border:1px solid #111;overflow:hidden;min-height:250px} .t{border:1px solid #111} .s{border:2px solid #900}";
    const ok = (/** @type {string} */ b) => comprobarListaNegra(`<style>${css}</style>${b}`).hallazgos.some((x) => x.codigo === "DIS-M5-tarjetas-anidadas");
    assert.equal(ok('<div class="m"><div class="t"><p>a</p></div></div>'), false);
    assert.equal(ok('<div class="v"><div class="t"><p>a</p></div></div>'), false);
    assert.equal(ok('<div data-marco class="t"><div class="t"><p>a</p></div></div>'), false);
    assert.equal(ok('<div class="t"><span class="s">SELLO</span><button class="s">Ir</button></div>'), false);
    assert.equal(ok('<div class="m"><div class="t"><div class="t"><p>a</p></div></div></div>'), true);
    assert.equal(ok('<div class="t"><div class="t"><p>a</p></div></div>'), true);
  });
});
