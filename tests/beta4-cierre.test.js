// @ts-check
/**
 * Spec 2026-12-29-beta4-cierre: que se sepa antes de empezar lo que va a parar.
 */
import "./helpers-sin-residuos.js";
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import { permitirSuscripcion } from "../core/llm-providers/permiso-suscripcion.js";
import { avisoDePermiso } from "../core/llm-providers/aviso-permiso.js";
import { avisoDeLenguaje } from "../core/lenguaje-admitido.js";
import { comprobarProyecto } from "../core/sandbox/preparar-imagen.js";
import { comprobarCritica } from "../core/diseno/critica.js";
import { comprobarTrazabilidad } from "../core/diseno/trazabilidad.js";
import { aprobarSpecDePrueba } from "./helpers-spec-aprobada.js";

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), "..");
const CLI = join(RAIZ, "cli", "index.js");
const leer = (/** @type {string} */ r) => readFileSync(join(RAIZ, r), "utf8").replace(/\r\n/g, "\n");
const carpeta = () => mkdtempSync(join(tmpdir(), "fragua-cierre-"));
const escribir = (/** @type {string} */ raiz, /** @type {string} */ rel, /** @type {string} */ texto) => {
  mkdirSync(dirname(join(raiz, rel)), { recursive: true });
  writeFileSync(join(raiz, rel), texto);
};
/** Sin las marcas de quién lanza las pruebas, sin proveedor heredado y con un estado de usuario propio. */
function entorno(home = carpeta()) {
  const env = { ...process.env, FRAGUA_HOME: home, FORGE_HOME: home, NO_COLOR: "1" };
  for (const k of ["CLAUDECODE", "CLAUDE_CODE_ENTRYPOINT", "FRAGUA_LLM_PROVIDER", "FORGE_LLM_PROVIDER", "ANTHROPIC_API_KEY", "OPENAI_API_KEY", "GEMINI_API_KEY", "OLLAMA_BASE_URL"]) delete env[k];
  return env;
}
const fragua = (/** @type {string} */ cwd, /** @type {NodeJS.ProcessEnv} */ env, /** @type {string[]} */ ...args) => {
  const r = spawnSync(process.execPath, [CLI, ...args], { cwd, env, encoding: "utf8", timeout: 120000 });
  return { codigo: r.status, salida: `${r.stdout}${r.stderr}` };
};

const ORDEN = "fragua config set llm.provider suscripcion-claude";

function conSuscripcion() {
  const cwd = carpeta();
  escribir(cwd, ".sdd/sdd.config.yaml", "llm:\n  provider: suscripcion-claude\n");
  return cwd;
}

describe("CA-001-01: el permiso de la suscripción se ve antes de gastar", () => {
  test("sin permiso hay aviso con la orden exacta; con permiso, con otro proveedor o sin configuración, no", () => {
    const cwd = conSuscripcion();
    const env = entorno();
    assert.equal(avisoDePermiso(cwd, env)?.orden, ORDEN);
    permitirSuscripcion(cwd, "suscripcion-claude", env);
    assert.equal(avisoDePermiso(cwd, env), null);
    assert.equal(avisoDePermiso(cwd, { ...env, FRAGUA_LLM_PROVIDER: "suscripcion-codex" })?.proveedor, "suscripcion-codex");
    assert.equal(avisoDePermiso(cwd, { ...env, FRAGUA_LLM_PROVIDER: "ollama" }), null);
    assert.equal(avisoDePermiso(carpeta(), env), null);
  });

  test("status y doctor lo dicen; con permiso callan", () => {
    const cwd = conSuscripcion();
    const env = entorno();
    for (const args of [["status"], ["doctor", "--sin-ping"], ["doctor", "--resumen", "--sin-ping"]]) {
      assert.ok(fragua(cwd, env, ...args).salida.includes(ORDEN), args.join(" "));
    }
    permitirSuscripcion(cwd, "suscripcion-claude", env);
    for (const args of [["status"], ["doctor", "--sin-ping"]]) assert.ok(!fragua(cwd, env, ...args).salida.includes(ORDEN), args.join(" "));
  });

  test("aprobar spec lo dice aunque la especificación ya esté firmada", () => {
    const cwd = conSuscripcion();
    escribir(cwd, ".sdd/estado.json", JSON.stringify({ pipeline_step: "spec", spec_activa: "s1", spec_aprobado: true }));
    escribir(cwd, ".sdd/especificaciones/s1/spec.md", "# Spec\n\n- **CA-001-01** algo\n");
    const env = entorno();
    aprobarSpecDePrueba(cwd, env);
    const r = fragua(cwd, env, "aprobar", "spec");
    assert.match(r.salida, /ya está aprobada/);
    assert.ok(r.salida.includes(ORDEN), r.salida);
  });
});

describe("CA-001-02: un lenguaje sin verificación se dice al empezar", () => {
  test("Java con o sin manifiesto, y los admitidos no avisan", () => {
    const conPom = carpeta();
    escribir(conPom, "pom.xml", "<project/>");
    assert.match(String(avisoDeLenguaje(conPom)?.texto), /Java.*JavaScript\/TypeScript, Python y Go/s);
    const suelto = carpeta();
    escribir(suelto, "src/facturas/Factura.java", "class Factura {}\n");
    assert.match(String(avisoDeLenguaje(suelto)?.texto), /Java/);
    const js = carpeta();
    escribir(js, "package.json", "{}");
    escribir(js, "src/Otro.java", "class Otro {}\n");
    assert.equal(avisoDeLenguaje(js), null);
    assert.equal(avisoDeLenguaje(carpeta()), null);
    const dependencias = carpeta();
    escribir(dependencias, "node_modules/x/A.java", "class A {}\n");
    assert.equal(avisoDeLenguaje(dependencias), null);
  });

  test("init, status y doctor lo dicen", () => {
    const cwd = carpeta();
    escribir(cwd, "test/Pruebas.java", "class Pruebas {}\n");
    const env = entorno();
    for (const args of [["init", "--integracion", "claude"], ["status"], ["doctor", "--sin-ping"]]) {
      assert.match(fragua(cwd, env, ...args).salida, /Fragua no puede verificar un proyecto Java/, args.join(" "));
    }
  });
});

describe("CA-001-03: Python con pyproject.toml y sin dependencias", () => {
  const py = (/** @type {string} */ toml) => {
    const cwd = carpeta();
    escribir(cwd, "pyproject.toml", toml);
    return comprobarProyecto(cwd, "python", "python -m unittest discover");
  };
  test("sin dependencias declaradas se admite", () => {
    assert.equal(py('[project]\nname = "reservas"\nversion = "0.1"\nrequires-python = ">=3.12"\n'), null);
    assert.equal(py('[project]\nname = "x"\ndependencies = [] # ninguna\n'), null);
    assert.equal(py('[project]\nname = "x"\ndependencies = [\n  # ninguna\n]\n'), null);
  });
  test("con dependencias, o sin poder asegurarlo, se detiene y dice qué hacer", () => {
    for (const toml of [
      '[project]\ndependencies = ["requests"]\n',
      '[project]\ndependencies = [\n  "requests",\n]\n',
      '[project.optional-dependencies]\nweb = ["flask"]\n',
      '[tool.poetry.dependencies]\nflask = "*"\n',
      '[dependency-groups]\ndev = ["ruff"]\n',
      '[project]\ndynamic = ["dependencies"]\n',
    ]) assert.match(String(py(toml)), /requirements\.txt/, toml);
    assert.match(String(py('[project]\ndependencies = ["requests"]\n')), /una por línea/);
  });
});

describe("CA-001-04: las instrucciones de diseño pasan su comprobación", () => {
  test("el formato de crítica de la skill se entiende entero", () => {
    const bloque = /## Formato de `critica\.md`\n[^`]*(?:`[^`\n]*`[^`]*)*```\n([\s\S]*?)```/.exec(leer("skills/critica-con-ojo-externo/SKILL.md"))?.[1] ?? "";
    assert.ok(bloque);
    const html = '<main data-n="2">x</main>';
    for (const modo of ["agente-aparte", "mismo-modelo-sin-agente-aparte"]) {
      const texto = bloque.replace(/^modo: .*$/m, `modo: ${modo}`).replace("## Dirección A", "## Dirección A · a.html")
        .replace(/^logo-tapado: .*$/m, "logo-tapado: se reconoce").replace(/^veredicto: .*$/m, "veredicto: presentable")
        .replace(/^- hallazgo: .*$/m, "- hallazgo: el botón compite con el título | elemento: [2] | cambio: bajarle el peso");
      const r = comprobarCritica(texto, { piezas: { "a.html": html } });
      assert.deepEqual(r.hallazgos, [], JSON.stringify(r.hallazgos));
    }
    for (const f of ["skills/critica-diseno/SKILL.md", "agents/critico-visual.md"]) assert.ok(leer(f).includes("mismo-modelo-sin-agente-aparte"), f);
  });

  test("los diagramas de las plantillas de especificación y de flujos pasan", () => {
    for (const plantilla of ["plantillas/especificacion.md", "plantillas/diseno/flujos.md"]) {
      const diagrama = /```mermaid\nflowchart[\s\S]*?```/.exec(leer(plantilla))?.[0] ?? "";
      assert.ok(diagrama, plantilla);
      const r = comprobarTrazabilidad({ flujos: `## Tarea 1\n\n${diagrama}\n` });
      assert.deepEqual(r.hallazgos, [], plantilla);
    }
  });

  test("un final ya escrito como «exito · CA» se admite, y el error nombra la forma de Fragua", () => {
    const flujo = (/** @type {string} */ c) => `## T\n\n\`\`\`mermaid\nflowchart TD\n a --> b([exito · ${c}])\n a --> c([error: x · CA-001-02])\n a --> d([vacio: x · CA-001-03])\n a --> e([cancelacion: x · CA-001-04])\n\`\`\`\n`;
    assert.deepEqual(comprobarTrazabilidad({ flujos: flujo("CA-001-01") }).hallazgos, []);
    assert.match(comprobarTrazabilidad({ flujos: flujo("listo") }).hallazgos[0].detalle, /CA-001-01/);
  });
});

describe("CA-001-05: la versión es una sola y los textos no la dan por pendiente", () => {
  const version = JSON.parse(leer("package.json")).version;
  test("manifiestos, bloqueo y sitio coinciden", () => {
    assert.equal(version, "5.0.0-beta.4");
    assert.equal(JSON.parse(leer("package-lock.json")).packages[""].version, version);
    assert.equal(JSON.parse(leer(".claude-plugin/plugin.json")).version, version);
    const mercado = JSON.parse(leer(".claude-plugin/marketplace.json"));
    assert.equal(mercado.metadata.version, version);
    assert.equal(mercado.plugins[0].version, version);
    assert.match(leer("CHANGELOG.md"), /^## \[5\.0\.0-beta\.4\] — 2026-12-31$/m);
  });
  test("ningún texto dice que la beta.4 está sin publicar ni que la beta.3 no lo está", () => {
    for (const f of ["README.md", "README.en.md", "docs/INSTALAR.md", "docs/referencia-cli.md", "docs/architecture.md", "docs/ESTADO-ACTUAL.md", "docs/CASOS-DE-USO.md", "docs-site/assets/data.js", "docs/api-http.md", "docs/TROUBLESHOOTING.md", "docs/CAMINO-LIGERO.md", "docs/servidor-mcp.md", "docs/USO-EN-OTRAS-HERRAMIENTAS.md"]) {
      assert.doesNotMatch(leer(f), /beta\.4`?\*{0,2}[^.;\n]{0,40}(sin publicar|not published|not yet on npm)|beta\.3 (aún no( está publicada)?\)|aún no está publicada|no está publicada)/i, f);
    }
  });
});

describe("CA-001-06: la guía de casos de uso", () => {
  test("está enlazada desde las portadas y sus órdenes existen", () => {
    for (const f of ["README.md", "README.en.md"]) assert.ok(leer(f).includes("docs/CASOS-DE-USO.md"), f);
    const guia = leer("docs/CASOS-DE-USO.md");
    for (const t of [/\.tgz/, /reservas/i, /incidencias/i, /Java/, /clave de API/i, /se detiene/i]) assert.match(guia, t);
    const ayuda = fragua(carpeta(), entorno(), "--help").salida + fragua(carpeta(), entorno(), "ayuda", "--todo").salida;
    const ordenes = new Set([...guia.matchAll(/^\s*(?:npx --no-install )?fragua ([a-z][a-z-]*)/gm)].map((m) => m[1]));
    assert.ok(ordenes.size >= 8);
    for (const o of ordenes) assert.ok(new RegExp(`fragua ${o}\\b`).test(ayuda), `fragua ${o} no sale en la ayuda`);
    for (const m of guia.matchAll(/\]\(([^)#\s]+\.md)(?:#[^)]*)?\)/g)) {
      if (!/^https?:/.test(m[1])) assert.ok(existsSync(join(RAIZ, "docs", m[1])), m[1]);
    }
  });
});
