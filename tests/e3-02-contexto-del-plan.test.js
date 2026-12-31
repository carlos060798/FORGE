// @ts-check
/** E3-02: la sección citada del plan y los criterios completos llegan a quien escribe; si no caben, parada con código. */

import { test, describe } from "node:test";
import assert from "node:assert/strict";

import { proyecto, ejecutarRol, ESPEC } from "./helpers-contexto.js";

const PLAN = `# Plan

## 7. Modelo de datos
Nada.

## 8. Contratos de API
GET /api/boletin/{documento} responde 200.

### Errores
404 {error}.

\`\`\`bash
## esto no es un título
\`\`\`
Fin de los contratos.

## 9. Estrategia de tests
No debe llegar.
`;
const SPEC = `# Spec
- [ ] **CA-001-01**: El boletín muestra la definitiva
      con dos decimales
      y avisa si falta una nota. (P1)
- [ ] **CA-001-02**: Otro criterio que no es de esta tarea.

## Flujo
exito([exito · CA-001-01])
`;
const tarea = { cubre_cas: ["CA-001-01"], seccion_plan: "8. Contratos de API", provee: ["GET /api/boletin"], consume: ["almacen"] };
const base = () => proyecto({ [`${ESPEC}/plan.md`]: PLAN, [`${ESPEC}/spec.md`]: SPEC });

describe("E3-02", () => {
  for (const rol of /** @type {const} */ (["planner", "qa", "coder"])) {
    test(`${rol}: llega la sección entera y el criterio con todas sus líneas`, async () => {
      const r = await ejecutarRol(rol, base(), tarea);
      assert.match(r.mensaje, /GET \/api\/boletin\/\{documento\} responde 200/);
      assert.match(r.mensaje, /404 \{error\}[^]*Fin de los contratos/);
      assert.doesNotMatch(r.mensaje, /No debe llegar|Modelo de datos|CA-001-02/);
      assert.match(r.mensaje, /con dos decimales\n +y avisa si falta una nota/);
      assert.match(r.mensaje, /Provee: GET \/api\/boletin/);
      // Lo del proyecto va delimitado como dato
      assert.match(r.mensaje, /forge-dato:[0-9a-f]+ inicio · sección del plan/);
      assert.ok(r.eventos.some((e) => e.type === "ciclo:contexto_proyecto" && e.payload.tokens > 0));
    });
  }

  test("el título se acepta sin su número", async () => {
    const r = await ejecutarRol("qa", base(), { seccion_plan: "contratos de api" });
    assert.match(r.mensaje, /Fin de los contratos/);
  });

  for (const [nombre, t, extra, codigo] of /** @type {[string, any, any, RegExp][]} */ ([
    ["la sección no existe", { seccion_plan: "12. No está" }, {}, /PLAN-SECCION-NO-ENCONTRADA/],
    ["no cabe", tarea, { motor: { contexto_max_bytes: 100 } }, /CONTEXTO-NO-CABE/],
    ["no hay especificación activa", tarea, { extra: { specPath: undefined } }, /PLAN-SECCION-NO-ENCONTRADA/],
  ])) {
    test(`${nombre}: pausa con código y sin llamar a ningún modelo`, async () => {
      for (const rol of /** @type {const} */ (["planner", "qa", "coder"])) {
        const r = await ejecutarRol(rol, base(), t, extra);
        assert.match(r.parcial.revision?.detalle ?? "", codigo);
        assert.equal(r.llamadas.length, 0);
      }
    });
  }

  test("dos secciones con el mismo título: pausa", async () => {
    const cwd = proyecto({ [`${ESPEC}/plan.md`]: "## A\nuno\n\n## A\ndos\n", [`${ESPEC}/spec.md`]: SPEC });
    const r = await ejecutarRol("qa", cwd, { seccion_plan: "A" });
    assert.match(r.parcial.revision.detalle, /PLAN-SECCION-REPETIDA/);
  });

  test("lo que se manda de contexto y lo del proyecto respeta el tope", async () => {
    const cwd = proyecto({ [`${ESPEC}/plan.md`]: PLAN, [`${ESPEC}/spec.md`]: SPEC, "src/grande.js": "x".repeat(50_000) });
    // El implementador no se llama con un archivo de la tarea recortado (E2-03): el recorte se mira con quien escribe las pruebas
    const r = await ejecutarRol("qa", cwd, { ...tarea, archivos: ["src/grande.js"] }, { motor: { contexto_max_bytes: 4000 } });
    assert.ok(Buffer.byteLength(r.mensaje) < 4000 + 2500, String(Buffer.byteLength(r.mensaje)));
    assert.match(r.mensaje, /contexto recortado/);
  });

  test("una tarea sin estos datos no recibe nada nuevo del plan ni de los criterios", async () => {
    const r = await ejecutarRol("qa", base(), { cubre_cas: ["CA-001-01"] });
    assert.doesNotMatch(r.mensaje, /sección del plan|Criterios completos|Provee:/i);
    assert.equal(r.eventos.filter((e) => e.type === "ciclo:contexto_proyecto").length, 0);
  });
});

describe("E3-02: implementador por turnos", () => {
  test("el primer mensaje lleva la sección y los criterios, que antes no veía", async () => {
    /** @type {string[]} */ const vistos = [];
    const extra = {
      admiteHerramientas: () => true,
      conversar: async (/** @type {any} */ p) => { vistos.push(p.mensajes[0].contenido); return { ok: true, contenido: [{ tipo: "texto", texto: "Listo." }], stopReason: "fin", inputTokens: 1, outputTokens: 1, modelo: "claude-sonnet-4-6", proveedor: "anthropic" }; },
    };
    await ejecutarRol("coder", base(), tarea, { motor: { implementador: "turnos" }, extra });
    assert.match(vistos[0], /Fin de los contratos/);
    assert.match(vistos[0], /con dos decimales/);
  });
});
