import { readFileSync as leerArchivo } from "node:fs";
const leerRaiz = (r) => leerArchivo(new URL("../" + r, import.meta.url), "utf8");
/**
 * Spec 2026-12-28-beta4-tanda-1: no gastar a ciegas ni dar por bueno lo que no lo es.
 */
import "./helpers-sin-residuos.js";
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { execSync } from "node:child_process";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { criteriosMalFormados } from "../core/evidencia/criterios.js";
import { comprobarCobertura } from "../core/ciclo/cobertura.js";
import { contextoDelProyecto, resumenDeConstitucion } from "../core/ciclo/contexto-proyecto.js";
import { detalleDeEstado } from "../core/ciclo/contratos.js";
import { detectarDisparadores } from "../core/modos/detectores.js";
import { detectStack } from "../core/stack-detector.js";
import { EventLog } from "../core/event-log.js";

const carpeta = () => mkdtempSync(join(tmpdir(), "fragua-b4-"));

describe("CA-001-01: los criterios que nadie leería detienen antes de gastar", () => {
  test("detecta CA-01 en viñetas, títulos, celdas y negrita", () => {
    const spec = "- **CA-01**: uno\n### CA-2 dos\n| CA-03 | tres |\n**CA-001-4** cuatro\n- [ ] CA-05 cinco\n";
    assert.deepEqual(criteriosMalFormados(spec), ["CA-01", "CA-2", "CA-03", "CA-001-4", "CA-05"]);
  });

  test("no marca la forma correcta, el grupo, la prosa, los comentarios ni el código", () => {
    const spec = [
      "### CA-001 Alta", "- **CA-001-01** uno", "- [ ] **CA-001-02**: dos", "- CA-001-01..03 rango",
      "La forma vieja CA-01 ya no se usa.", "<!--", "- CA-9 comentado", "-->", "```", "- CA-8 en código", "```",
    ].join("\n");
    assert.deepEqual(criteriosMalFormados(spec), []);
  });

  test("la comprobación de arranque lo dice por la especificación y por la tarea", () => {
    const porSpec = comprobarCobertura({ specMd: "- CA-01: uno\n", tareas: [{ id: "T001" }] });
    const porTarea = comprobarCobertura({ specMd: "- CA-001-01: uno\n", tareas: [{ id: "T001", cubre_cas: ["CA-001-01", "CA-02"] }] });
    for (const r of [porSpec, porTarea]) assert.equal(r.problemas[0].codigo, "COBERTURA-CA-FORMATO");
    assert.match(porSpec.problemas[0].texto, /CA-01.*CA-001-01/);
    assert.match(porTarea.problemas[0].texto, /CA-02/);
  });

  test("al construir el contexto se para sin llamar a ningún modelo", () => {
    const r = contextoDelProyecto(
      { cwd: carpeta(), tarea: { id: "T001", cas: ["CA-01"] } },
      { config: { motor: { contexto_max_bytes: 100_000 } } },
    );
    assert.match(String(r.fallo), /^CRITERIO-FORMATO: .*CA-01/);
  });
});

describe("CA-001-02: la autoría no es autenticación", () => {
  const de = (variables) => {
    const dir = carpeta();
    writeFileSync(join(dir, ".env.example"), variables.map((v) => `${v}=`).join("\n"));
    return detectarDisparadores(dir).filter((d) => d.dato === "auth").map((d) => d.detalle);
  };

  test("AUTHOR y AUTHORS no disparan", () => {
    assert.deepEqual(de(["AUTHOR", "AUTHOR_NAME", "GIT_AUTHOR_EMAIL", "AUTHORS_FILE"]), []);
  });

  test("lo de autenticación y autorización sigue disparando", () => {
    const si = ["AUTH_SECRET", "NEXTAUTH_URL", "AUTH0_DOMAIN", "OAUTH_CLIENT", "AUTHORIZATION_KEY", "AUTHORITY", "BASIC_AUTH", "AUTHSECRET"];
    assert.deepEqual(de(si).sort(), [...si].sort());
  });
});

describe("CA-001-03: sin forma de probar, la orden falla", () => {
  test("la orden propuesta no puede salir bien", () => {
    const orden = detectStack(carpeta()).test_cmd;
    assert.throws(() => execSync(orden, { stdio: "pipe" }), (e) => e.status === 1);
  });
});

describe("CA-001-04: la plantilla sin rellenar no viaja", () => {
  const plantilla = readFileSync(new URL("../plantillas/constitucion.md", import.meta.url), "utf8");

  test("con la plantilla intacta no queda ningún hueco", () => {
    assert.doesNotMatch(resumenDeConstitucion(plantilla), /\[[^\]\n]{1,}\]\s*(%|\||$)|\[LENGUAJE\]|\[HERRAMIENTA\]|\[X\]/m);
  });

  test("lo que la persona escribió se conserva, también con corchetes propios y casillas", () => {
    const md = "## Restricciones\n- NO guardar claves en [config]\n- [X] revisado por la dueña\n- cobertura [X]%\n";
    const r = resumenDeConstitucion(md);
    assert.match(r, /NO guardar claves/);
    assert.match(r, /revisado por la dueña/);
  });
});

describe("CA-001-05: la pausa se entiende y es igual al retomar", () => {
  test("conserva el principio y dice qué recibió el agente", () => {
    const motivo = `(1) el formato del horario. ${"x".repeat(3000)} FIN`;
    const d = detalleDeEstado("tester", { estado: "falta_contexto", motivo });
    assert.match(d, /\(1\) el formato del horario/);
    assert.match(d, /\[recortado\]/);
    assert.match(d, /solo recibe los criterios/);
  });

  test("el registro de eventos conserva el motivo completo para resume", () => {
    const log = new EventLog(carpeta());
    const estados = log.replayTaskStates([{ type: "task_paused", taskId: "T002", ts: "x", payload: { motivo: "salida_invalida", detalle: "FALTA-CONTEXTO: algo" } }]);
    assert.equal(estados.get("T002").detalle, "FALTA-CONTEXTO: algo");
  });
});

describe("lo que encontró la revisión", async () => {
  const { criteriosMalFormados } = await import("../core/evidencia/criterios.js");
  const { resumenDeConstitucion, lineasSinRellenar } = await import("../core/ciclo/contexto-proyecto.js");
  const { ordenParaFirma, SIN_ORDEN_DE_PRUEBAS } = await import("../core/stack-detector.js");

  test("CA-001-01: también se detectan sin viñeta, en cita, entre corchetes o con letra", () => {
    for (const l of ["CA-01: entra", "> - CA-01", "- [CA-01] entra", "- Criterio CA-01: entra", "- CA-01a entra"]) {
      assert.equal(criteriosMalFormados(l).length, 1, l);
    }
    assert.deepEqual(criteriosMalFormados("CA-001 a CA-005 cubren la entrada."), []);
    assert.deepEqual(criteriosMalFormados("```\n<!--\n```\n- CA-01: real\n-->\n"), ["CA-01"]);
  });

  test("CA-001-01: un criterio sin su segundo número no desaparece por tener hermanos", () => {
    assert.deepEqual(criteriosMalFormados("- CA-001: el total incluye impuesto\n- **CA-001-02** dos\n"), ["CA-001"]);
    assert.deepEqual(criteriosMalFormados("**CA-001** Alta\n- CA-001-01 uno\n"), []);
  });

  test("CA-001-04: una línea escrita por la persona se conserva aunque lleve corchetes", () => {
    const md = "## Restricciones\n\n- NO editar el archivo [...] sin permiso\n- Cobertura mínima 80%. Tests obligatorios para [áreas].\n";
    const r = resumenDeConstitucion(md);
    assert.match(r, /sin permiso/);
    assert.match(r, /80%/);
    assert.equal(lineasSinRellenar(md), 0);
    assert.ok(lineasSinRellenar(leerRaiz("plantillas/constitucion.md")) > 0);
  });

  test("CA-001-03: el texto nuevo de la orden sin pruebas no cambia la huella firmada", () => {
    assert.equal(ordenParaFirma(SIN_ORDEN_DE_PRUEBAS), 'echo "No se detectó framework de tests"');
    assert.equal(ordenParaFirma("npm test"), "npm test");
  });

  test("CA-001-06: ningún documento publicado dice que la beta.3 no está publicada", () => {
    for (const f of ["docs/DESPLIEGUE.md", "docs/PARA-NO-TECNICOS.md", "README.md", "docs/INSTALAR.md"]) {
      assert.doesNotMatch(leerRaiz(f), /beta\.3 aún no está publicada/, f);
    }
  });
});
