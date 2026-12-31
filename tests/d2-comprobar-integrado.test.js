// @ts-check
/**
 * D2-02, D2-05 y D2-12 dentro de `comprobarDiseno` (lo que ejecuta «diseno comprobar»): paleta frente a las bases y entre
 * direcciones (aviso), DESIGN.md y formulario técnico en «todo».
 */
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync, copyFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";

import { comprobarDiseno } from "../core/diseno/comprobar.js";

const aqui = (/** @type {string} */ r) => fileURLToPath(new URL(r, import.meta.url));
const VALIDO = readFileSync(aqui("./fixtures/d2/design-md/valido.md"), "utf8");

async function conProyecto(/** @type {(raiz: string, d: string) => Promise<void>} */ fn) {
  const raiz = mkdtempSync(join(tmpdir(), "fragua-d2-int-"));
  const d = join(raiz, ".sdd", "diseno");
  mkdirSync(join(d, "direcciones"), { recursive: true });
  for (const n of ["a", "b", "c"]) for (const e of ["md", "html"]) copyFileSync(aqui(`./fixtures/d2/muestra/${n}.${e}`), join(d, "direcciones", `${n}.${e}`));
  try { await fn(raiz, d); } finally { rmSync(raiz, { recursive: true, force: true }); }
}
const tokens = (/** @type {string[]} */ c) => `tokens:\n\`\`\`yaml\ncolors:\n  fondo: "${c[0]}"\n  superficie: "${c[1]}"\n  texto: "${c[2]}"\n  texto-secundario: "${c[3]}"\n  acento: "${c[4]}"\n\`\`\`\n`;

describe("comprobarDiseno: unicidad, DESIGN.md y brief", () => {
  test("paletas con papeles: direcciones casi iguales dan aviso M6 y no bloquean", () => conProyecto(async (raiz, d) => {
    for (const n of ["a", "b", "c"]) {
      const f = join(d, "direcciones", `${n}.md`);
      writeFileSync(f, readFileSync(f, "utf8").replace(/\r\n/g, "\n").replace(/tokens:\n```yaml[\s\S]*?```\n?/, tokens(["#FAF7F2", "#FFFFFF", "#1F2A37", "#5B6472", "#B4471F"])));
    }
    const r = await comprobarDiseno({ raiz, objetivo: "direcciones" });
    const m6 = r.hallazgos.filter((h) => h.id === "M6");
    assert.ok(m6.some((h) => h.codigo === "DIS-DIRECCIONES-CERCANAS"), JSON.stringify(m6));
    assert.ok(m6.every((h) => h.gravedad === "aviso"));
    assert.equal(r.direcciones.a.estado, "presentable");
  }));
  test("sin papeles, M6 queda sin comprobar", () => conProyecto(async (raiz) => {
    const r = await comprobarDiseno({ raiz, objetivo: "direcciones" });
    assert.equal(r.comprobaciones.find((c) => c.id === "M6")?.estado, "sin-comprobar");
  }));
  test("«todo» valida el DESIGN.md con tokens; uno antiguo solo avisa", () => conProyecto(async (raiz) => {
    writeFileSync(join(raiz, "DESIGN.md"), VALIDO);
    let r = await comprobarDiseno({ raiz, objetivo: "todo" });
    assert.equal(r.comprobaciones.find((c) => c.id === "DESIGN")?.estado, "pasa");
    writeFileSync(join(raiz, "DESIGN.md"), VALIDO.replace('"#5B6472"', '"#9AA3AE"'));
    r = await comprobarDiseno({ raiz, objetivo: "todo" });
    assert.ok(r.hallazgos.some((h) => h.codigo === "DIS-PAR-FALLA" && h.gravedad === "error"));
    writeFileSync(join(raiz, "DESIGN.md"), "# Mi diseño\n");
    r = await comprobarDiseno({ raiz, objetivo: "todo" });
    assert.deepEqual(r.hallazgos.filter((h) => h.id === "DESIGN").map((h) => [h.codigo, h.gravedad]), [["DIS-SIN-FRONTMATTER", "aviso"]]);
  }));
  test("«todo» valida el formulario técnico del brief; el brief guiado, sin bloque, no se toca", () => conProyecto(async (raiz, d) => {
    writeFileSync(join(d, "brief.md"), "# Brief\n\n- Producto: notas\n");
    let r = await comprobarDiseno({ raiz, objetivo: "todo" });
    assert.equal(r.comprobaciones.some((c) => c.id === "brief"), false);
    writeFileSync(join(d, "brief.md"), "```yaml\nnivel: B\n```\n");
    r = await comprobarDiseno({ raiz, objetivo: "todo" });
    assert.ok(r.hallazgos.some((h) => h.codigo === "DIS-BRIEF-nivel"));
  }));
});
