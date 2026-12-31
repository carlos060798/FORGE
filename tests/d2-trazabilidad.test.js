// @ts-check
/** D2-06 (330, DF-04) sin la firma: criterios de pantalla, flujos con sus finales y elementos numerados con nota. */
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath } from "node:url";
import { comprobarTrazabilidad } from "../core/diseno/trazabilidad.js";
import { comprobarDiseno } from "../core/diseno/comprobar.js";

const PLANTILLAS = join(dirname(fileURLToPath(import.meta.url)), "..", "plantillas");
const lee = (/** @type {string} */ ...p) => readFileSync(join(PLANTILLAS, ...p), "utf8");
const FLUJOS = `## Confirmar turno

\`\`\`mermaid
flowchart TD
  a([Abre]) --> b{¿Confirma?}
  b -- sí --> exito([exito: confirmado · C-01])
  b -- falla --> error([error: no se envió · C-02])
  b -- no --> cancelacion([cancelacion: vuelve · C-03])
  a -- sin turnos --> vacio([vacio: cómo pedirlo · C-04])
\`\`\`
`;
const SPEC = "- C-01 [pantalla] Confirmar el turno (`pantallas/01-confirmar.html`).\n- C-02 Guardar.\n";
const PANTALLA = '<button data-n="1">Confirmar</button><p data-n="2">Hora</p>';
const NOTAS = "## 01 Confirmar turno\n\n| n | Elemento | Hace | Criterio |\n|---|---|---|---|\n| 1 | Botón | confirma | C-01 |\n| 2 | Hora | informa | C-01 |\n";
const base = { flujos: FLUJOS, specs: { "spec.md": SPEC }, pantallas: { "01-confirmar.html": PANTALLA }, notas: NOTAS };
const codigos = (/** @type {Parameters<typeof comprobarTrazabilidad>[0]} */ o) => comprobarTrazabilidad(o).hallazgos.map((h) => h.codigo);

describe("D2-06: trazabilidad del diseño", () => {
  test("completo pasa", () => assert.deepEqual(comprobarTrazabilidad(base).hallazgos, []));
  test("criterio de pantalla sin boceto, o con uno que no existe", () => {
    assert.deepEqual(codigos({ ...base, specs: { "spec.md": "- C-01 [pantalla] Confirmar.\n" } }), ["DIS-CRITERIO-SIN-BOCETO"]);
    assert.deepEqual(codigos({ ...base, specs: { "spec.md": "- C-01 [pantalla] Ver (`pantallas/09-otra.html`).\n" } }), ["DIS-CRITERIO-SIN-BOCETO"]);
  });
  test("la cita puede ir en la línea de continuación y la mención entre comillas no cuenta", () => {
    assert.deepEqual(codigos({ ...base, specs: { "spec.md": "Marca con `[pantalla]` los criterios.\n\n- C-01 [pantalla] Confirmar,\n  boceto pantallas/01-confirmar.html.\n" } }), []);
  });
  test("flujo sin un final; «no-aplica» con motivo lo cubre", () => {
    const sin = FLUJOS.replace(/\n  a -- sin turnos.*\n/, "\n");
    assert.deepEqual(codigos({ ...base, flujos: sin }), ["DIS-FLUJO-SIN-FINAL"]);
    assert.deepEqual(codigos({ ...base, flujos: `${sin}\nno-aplica: vacio — siempre hay un turno\n` }), []);
    assert.deepEqual(codigos({ ...base, flujos: `${sin}\nno-aplica: vacio\n` }), ["DIS-FLUJO-SIN-FINAL"]);
  });
  test("final sin criterio y elemento sin nota", () => {
    assert.deepEqual(codigos({ ...base, flujos: FLUJOS.replace(" · C-02", "") }), ["DIS-FINAL-SIN-CRITERIO"]);
    assert.deepEqual(codigos({ ...base, notas: NOTAS.replace(/\| 2 .*\n/, "") }), ["DIS-ELEMENTO-SIN-NOTA"]);
  });
  test("las plantillas del paquete cumplen", () => {
    const h = comprobarTrazabilidad({ flujos: lee("diseno", "flujos.md"), specs: { "spec.md": lee("especificacion.md") }, pantallas: {}, notas: lee("diseno", "pantallas.md") }).hallazgos;
    assert.deepEqual(h, []);
  });
  test("«diseno comprobar todo» la incluye; sin flujos ni pantallas no añade nada", async () => {
    const raiz = mkdtempSync(join(tmpdir(), "fragua-d2-traza-"));
    try {
      const D = join(raiz, ".sdd", "diseno");
      mkdirSync(D, { recursive: true });
      mkdirSync(join(raiz, ".sdd", "especificaciones", "001-turno"), { recursive: true });
      let r = await comprobarDiseno({ raiz, objetivo: "todo" });
      assert.equal(r.comprobaciones.filter((c) => c.id === "trazabilidad").length, 0);
      writeFileSync(join(D, "flujos.md"), FLUJOS);
      writeFileSync(join(raiz, ".sdd", "especificaciones", "001-turno", "spec.md"), "- C-01 [pantalla] Confirmar.\n");
      r = await comprobarDiseno({ raiz, objetivo: "todo" });
      assert.ok(r.hallazgos.some((h) => h.codigo === "DIS-CRITERIO-SIN-BOCETO"), JSON.stringify(r.hallazgos));
    } finally { rmSync(raiz, { recursive: true, force: true }); }
  });
});
