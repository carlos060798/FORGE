// @ts-check
/**
 * Spec 2026-12-29-una-sola-puerta-de-entrada (borrador): el programa y los documentos dicen la misma primera orden y el mismo número de
 * firmas; `init` en la ruta guiada cabe en 15 líneas sin callar avisos; y nada sin comprobar lleva la marca de éxito.
 */
import "./helpers-sin-residuos.js";
import "./helpers-como-persona.js";
import { test, describe, before } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { PUERTA } from "../core/instalacion/puerta-de-entrada.js";
import { aprobarConIdentidad, hashDeArchivo } from "../core/aprobaciones-identidad.js";
import { ejecutar, escenario, lineas } from "./fixtures/ciclo-guionizado.mjs";

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), "..");
const casa = mkdtempSync(join(tmpdir(), "puerta-casa-"));
const carpeta = (/** @type {string} */ nombre) => { const d = join(mkdtempSync(join(tmpdir(), "puerta ")), nombre); mkdirSync(d); return d; };
const leer = (/** @type {string} */ r) => readFileSync(join(RAIZ, r), "utf8").replace(/\r\n/g, "\n");
/** Lo que una persona que no programa no tiene por qué conocer. */
const INTERNAS = /\bMCP\b|\bhooks?\b|\bPATH\b|\bsandbox\b|\bsettings\b/i;

/** @param {string} dir @param {...string} args */
function fragua(dir, ...args) {
  const { NODE_TEST_CONTEXT: _omitida, ...heredado } = process.env;
  const r = spawnSync(process.execPath, [join(RAIZ, "cli", "index.js"), ...args], {
    cwd: dir, encoding: "utf8", input: "",
    env: { ...heredado, HOME: casa, USERPROFILE: casa, LOCALAPPDATA: casa, FRAGUA_HOME: casa, FORGE_HOME: casa, NO_COLOR: "1", ANTHROPIC_API_KEY: "", CLAUDE_API_KEY: "", OPENAI_API_KEY: "", GEMINI_API_KEY: "" },
  });
  return { codigo: r.status, salida: `${r.stdout}${r.stderr}`.replace(/\r\n/g, "\n") };
}
const numeroDeLineas = (/** @type {string} */ t) => t.trimEnd().split("\n").length;
/** La primera orden del chat que nombra un texto. */
const primera = (/** @type {string} */ t) => /(?<![\w./-])\/(forge|sdd\.[a-zñ-]+)/.exec(t)?.[1];
/** Cuántas firmas promete un texto: 1, 2, o null si no habla de ello. @param {string} t */
function firmas(t) {
  const dos = /dos veces|firma dos|sign(?:s)? twice/i.test(t);
  const una = /una sola vez|only once/i.test(t);
  assert.ok(!(dos && una), `promete una y dos firmas a la vez:\n${t}`);
  return dos ? 2 : una ? 1 : null;
}

describe("CA-001-01 y CA-001-04: el programa dice lo mismo en todas partes", () => {
  for (const ruta of /** @type {const} */ (["guiado", "tecnico"])) {
    test(`ruta ${ruta}`, () => {
      const dir = carpeta("mí proyecto");
      const init = fragua(dir, "init", "--integracion", "claude", "--ruta", ruta);
      assert.equal(init.codigo, 0, init.salida);
      const detalle = fragua(dir, "init", "--detalle");
      const desde = (/** @type {string} */ t, /** @type {RegExp} */ marca) => { const i = t.search(marca); assert.ok(i >= 0, `falta ${marca} en:\n${t}`); return t.slice(i); };
      const textos = {
        init: desde(init.salida, ruta === "guiado" ? /hoja de ruta/i : /Primera orden/),
        "init --detalle": desde(detalle.salida, /Comprueba el entorno/),
        doctor: desde(fragua(dir, "doctor", "--detalle").salida, /Siguiente paso/),
        "doctor --resumen": desde(fragua(dir, "doctor", "--resumen").salida, /En el CHAT/),
        status: desde(fragua(dir, "status").salida, /Siguiente paso/),
        fragua: desde(fragua(dir).salida, /Siguiente paso/),
      };
      for (const [donde, texto] of Object.entries(textos)) {
        assert.equal(primera(texto), PUERTA[ruta].comando, `${donde}:\n${texto}`);
        assert.equal(firmas(texto), PUERTA[ruta].firmas, `${donde}:\n${texto}`);
      }
      const aprobar = fragua(dir, "aprobar", "spec");
      assert.equal(aprobar.codigo, 1);
      assert.equal(primera(aprobar.salida), PUERTA[ruta].comando, aprobar.salida);
      if (ruta === "tecnico") {
        // Quien programa conserva sus pasos y su detalle sin pedirlo
        assert.match(init.salida, /MCP/);
        for (const paso of ["especificar", "planificar", "tareas", "implementar", "estado"]) assert.match(textos.status + textos.init, new RegExp(`/sdd\\.${paso}`));
      }
    });
  }

  test("Codex: la misma puerta, con su forma de invocarla", () => {
    const dir = carpeta("codex");
    const init = fragua(dir, "init", "--integracion", "codex");
    assert.match(init.salida, /\$forge/);
    assert.match(fragua(dir, "status").salida, /\$forge/);
  });
});

describe("CA-001-02: los documentos dicen lo mismo que el programa", () => {
  const trozo = (/** @type {string} */ archivo, /** @type {RegExp} */ desde, /** @type {RegExp} */ hasta) => {
    const t = leer(archivo);
    const i = t.search(desde);
    assert.ok(i >= 0, `${archivo}: falta ${desde}`);
    const resto = t.slice(i);
    const salto = resto.indexOf("\n") + 1;
    const j = resto.slice(salto).search(hasta);
    assert.ok(j >= 0, `${archivo}: falta ${hasta}`);
    return resto.slice(0, salto + j);
  };
  /** @type {[string, RegExp, RegExp, "guiado" | "tecnico"][]} */
  const TROZOS = [
    ["README.md", /^1\. \*\*Instalar\*\*/m, /^#/m, "guiado"],
    ["README.en.md", /^1\. \*\*Install\*\*/m, /^#/m, "guiado"],
    ["README.md", /^\/forge "/m, /^```/m, "guiado"],
    ["README.en.md", /^\/forge "/m, /^```/m, "guiado"],
    ["README.md", /^\/sdd\.especificar "/m, /^```/m, "tecnico"],
    ["README.en.md", /^\/sdd\.especificar "/m, /^```/m, "tecnico"],
    ["QUICK-START.md", /^## Empieza aquí/m, /^### /m, "guiado"],
    ["QUICK-START.en.md", /^## Start here/m, /^### /m, "guiado"],
    ["QUICK-START.md", /^### Vía técnica/m, /^## /m, "tecnico"],
    ["QUICK-START.en.md", /^### Technical route/m, /^## /m, "tecnico"],
  ];
  for (const [archivo, desde, hasta, ruta] of TROZOS) {
    test(`${archivo} · ${desde.source} · ${ruta}`, () => {
      const t = trozo(archivo, desde, hasta);
      assert.equal(primera(t), PUERTA[ruta].comando, t);
      // Un bloque de órdenes cuenta las firmas por las veces que aparece la orden; la prosa, por lo que dice
      const n = desde.source.startsWith("^\\/") ? t.split("fragua aprobar spec").length - 1 : firmas(t);
      assert.equal(n, PUERTA[ruta].firmas, t);
    });
  }

  test("la orden del chat promete una sola firma, y la página para no técnicos empieza por la misma", () => {
    assert.equal(PUERTA.guiado.firmas, 1);
    assert.match(leer("commands/forge.md"), /apruebas todo junto, una sola vez/);
    assert.equal(primera(leer("docs/QUIERO-CREAR-ALGO.md")), PUERTA.guiado.comando);
    const quince = trozo("docs/PRIMEROS-15-MINUTOS.md", /\*\*Dos maneras\.\*\*/, /\n\n/);
    assert.match(quince, /`\/forge`[^.]*[\s\S]*una sola vez[\s\S]*vía técnica[\s\S]*dos veces/);
  });
});

describe("CA-001-03: una sola firma es verdad", () => {
  const SPEC = ".sdd/especificaciones/s1/spec.md";
  const QUIEN = { email: "dueno@ejemplo.test", nombre: "Dueño", usuarioSO: "dueno" };
  test("con todo preparado, una aprobación lleva de la especificación al ciclo", async () => {
    const e = escenario({ mutacion: "no" });
    const poner = (/** @type {string} */ r, /** @type {string} */ t) => { mkdirSync(dirname(join(e.dir, r)), { recursive: true }); writeFileSync(join(e.dir, r), t); };
    const registro = join(e.dir, ".sdd", "aprobaciones.jsonl");
    rmSync(registro);
    poner(".sdd/estado.json", JSON.stringify({ pipeline_step: "spec", spec_activa: "s1" }));
    poner(SPEC, "---\nid: s1\nestado: borrador\npruebas_en: docker\n---\n\n# Sumar\n\n- **CA-001-01** suma(2, 3) da 5.\n");
    poner(".sdd/especificaciones/s1/plan.md", "# Plan\n\nSe escribe src/suma.js con dos funciones, sin dependencias.\n");
    poner(".sdd/estado-tareas.json", JSON.stringify({ tareas: [{ id: "T1", agente: "desarrollador-backend", criterios: ["CA-001-01"], prompt: "Implementa suma(a, b) y esPar(n) en src/suma.js" }] }));
    process.env.FORGE_HOME = process.env.FRAGUA_HOME = e.home;
    const antes = await ejecutar(e, ["step", "plan"], { real: true });
    assert.notEqual(antes.codigo, 0, "sin firma no se avanza");

    // La persona firma una vez (terminal y código inyectados, como en el resto del repositorio)
    await aprobarConIdentidad(/** @type {any} */ ({
      cwd: e.dir, tipo: "spec", id: "s1", artefacto: SPEC, sha256: hashDeArchivo(e.dir, join(e.dir, SPEC)), stdin: { isTTY: true }, stdout: { isTTY: true },
      leerLinea: async () => "ABCDEF", codigo: "ABCDEF", escribir: () => {}, identidad: () => QUIEN,
      env: { ...process.env, FORGE_LLM_PROVIDER: "stub", FRAGUA_LLM_PROVIDER: "stub" },
    }));
    // Lo mismo que anota `fragua aprobar spec` al terminar
    poner(".sdd/estado.json", JSON.stringify({ pipeline_step: "spec", spec_activa: "s1", spec_aprobado: true }));

    for (const paso of ["plan", "tasks"]) {
      const r = await ejecutar(e, ["step", paso], { real: true });
      assert.equal(r.codigo, 0, r.salida);
    }
    const run = await ejecutar(e, ["run"]);
    assert.equal(run.codigo, 0, run.salida);
    assert.equal(lineas(registro).length, PUERTA.guiado.firmas);

    // Y no es una puerta más floja: si cambia lo firmado, se vuelve a pedir
    poner(".sdd/especificaciones/s1/plan.md", "# Plan\n\nOtro distinto.\n");
    const cambiado = await ejecutar(e, ["run"]);
    assert.notEqual(cambiado.codigo, 0);
    assert.match(cambiado.salida, /fragua aprobar spec/);
  });

  test("CA-001-05: quien va a firmar sin plan ni tareas lo sabe antes", () => {
    const dir = carpeta("sin-plan");
    fragua(dir, "init", "--template", "api-rest");
    const r = fragua(dir, "aprobar", "spec");
    assert.match(r.salida, /faltan el plan o las tareas: si firmas ahora, tendrás que firmar otra vez/);
    assert.match(r.salida, /\/forge/);
  });
});

describe("CA-002-01 y CA-002-02: la pantalla corta de init", () => {
  const corta = (/** @type {{ codigo: number|null, salida: string }} */ r) => {
    assert.equal(r.codigo, 0, r.salida);
    assert.ok(numeroDeLineas(r.salida) <= 15, `${numeroDeLineas(r.salida)} líneas:\n${r.salida}`);
    assert.doesNotMatch(r.salida, INTERNAS);
  };
  for (const clave of ["claude", "codex", "gemini", "cursor", "windsurf", "opencode", "agents"]) {
    test(`${clave}: vacía y repetida`, () => {
      const dir = carpeta("vacía");
      corta(fragua(dir, "init", "--integracion", clave));
      corta(fragua(dir, "init"));
    });
  }

  test("proyecto existente, con lo suyo: cabe, cuenta lo que se añadió y no pisa nada", () => {
    const dir = carpeta("existente");
    writeFileSync(join(dir, "package.json"), '{"name":"x","type":"module","scripts":{"test":"node --test"}}');
    writeFileSync(join(dir, "CLAUDE.md"), "# Lo mío\n");
    writeFileSync(join(dir, "AGENTS.md"), "# Mis reglas\n");
    mkdirSync(join(dir, ".claude"));
    writeFileSync(join(dir, ".claude", "settings.json"), '{"permissions":{"allow":["Bash(ls)"]}}');
    const r = fragua(dir, "init", "--integracion", "claude,codex");
    corta(r);
    assert.match(r.salida, /CLAUDE\.md/);
    assert.match(r.salida, /⚠.*AGENTS\.md/);
    assert.match(r.salida, /Qué hacer:.*AGENTS\.propuesto\.md/);
    assert.match(readFileSync(join(dir, "CLAUDE.md"), "utf8"), /# Lo mío/);
    assert.equal(readFileSync(join(dir, "AGENTS.md"), "utf8"), "# Mis reglas\n");
  });

  test("dice cuándo no protege el guardián, y lo pedido con --ui", () => {
    const r = fragua(carpeta("límites"), "init", "--integracion", "claude,codex", "--ui");
    corta(r);
    assert.match(r.salida, /si Codex CLI no llega a arrancarlo, la acción pasa/);
    // Con la versión instalada a la vista se avisa solo si no llega; sin poder saberla, se dice cuál hace falta
    if (!/Tu Claude Code es la/.test(r.salida) && /claude --version/.test(fragua(carpeta("versión"), "init", "--detalle").salida)) assert.match(r.salida, /hace falta Claude Code \d+\.\d+\.\d+ o posterior/);
    assert.match(r.salida, /fragua ui/);
  });

  test("la plantilla cabe y dice que falta firmar", () => {
    const r = fragua(carpeta("plantilla"), "init", "--template", "api-rest");
    corta(r);
    assert.match(r.salida, /sin aprobar/);
  });

  test("un lenguaje sin verificación se dice también en la pantalla corta", () => {
    const dir = carpeta("java");
    writeFileSync(join(dir, "pom.xml"), "<project/>");
    const r = fragua(dir, "init");
    corta(r);
    assert.match(r.salida, /⚠.*Java/);
  });

  test("--detalle enseña lo técnico, y si algo no se pudo escribir sale todo con su error", () => {
    const dir = carpeta("detalle");
    const completo = fragua(dir, "init", "--detalle");
    assert.ok(numeroDeLineas(completo.salida) > 15);
    assert.match(completo.salida, /MCP/);
    const roto = carpeta("roto");
    writeFileSync(join(roto, ".claude"), "esto es un archivo, no una carpeta");
    const r = fragua(roto, "init");
    assert.notEqual(r.codigo, 0, r.salida);
    assert.match(r.salida, /No se escribe/);
    assert.doesNotMatch(r.salida, /✓ Fragua instalado/);
  });
});

describe("CA-002-03: una orden desconocida ayuda a seguir", () => {
  /** @type {string} */ let dir;
  before(() => { dir = carpeta("ordenes"); fragua(dir, "init"); });
  for (const [escrita, espera] of /** @type {[string, RegExp][]} */ ([
    ["estatus", /¿Querías decir «fragua status»\?/], ["docter", /¿Querías decir «fragua doctor»\?/], ["firmar", /«fragua aprobar spec»/],
    ["publicar", /publica/], ["deshacer", /versión anterior|fragua volver/], ["sdd.especificar", /chat[\s\S]*\/forge/], ["/forge", /chat[\s\S]*\/forge/],
    ["xyzzy", /siguiente paso[\s\S]*\/forge/],
  ])) {
    test(escrita, () => {
      const r = fragua(dir, escrita);
      assert.equal(r.codigo, 1);
      assert.match(r.salida, /Comando desconocido/);
      assert.match(r.salida, espera);
      // No se propone una orden que no existe en esta versión
      const propuesta = /«fragua ([a-z-]+)/.exec(r.salida)?.[1];
      if (propuesta) assert.match(leer("cli/index.js"), new RegExp(`case "${propuesta}"`));
    });
  }
  test("sin proyecto, el siguiente paso es instalar", () => {
    assert.match(fragua(carpeta("nada"), "xyzzy").salida, /fragua init/);
  });
});

describe("CA-002-04: sin comprobar no lleva la marca de éxito", () => {
  test("init y doctor recién instalado", () => {
    const dir = carpeta("marcas");
    const init = fragua(dir, "init", "--detalle").salida;
    const corto = fragua(dir, "init").salida;
    const doctor = fragua(dir, "doctor").salida;
    assert.match(doctor, /nunca se ha ejecutado/);
    for (const linea of `${init}\n${corto}\n${doctor}`.split("\n").filter((l) => l.includes("✓"))) {
      assert.doesNotMatch(linea, /nunca se ha|sin probar|sin comprobar|no comprobad|sin verificar|no verificad|omitid|no instalad|no está instalad/i);
    }
  });
});

describe("CA-002-05: PowerShell bloquea el guion", () => {
  test("los documentos de inicio dicen cómo seguir y ninguno pide bajar la seguridad", () => {
    for (const d of ["README.md", "README.en.md", "QUICK-START.md", "QUICK-START.en.md", "docs/INSTALAR.md", "docs/PRIMEROS-15-MINUTOS.md", "docs/QUIERO-CREAR-ALGO.md", "docs/CAMINO-LIGERO.md", "docs/TROUBLESHOOTING.md", "docs/getting-started.md", "docs/PROBAR-EN-5-MINUTOS.md"]) {
      const t = leer(d);
      assert.match(t, /fragua\.cmd/, d);
      assert.doesNotMatch(t, /ExecutionPolicy/i, d);
    }
  });
});
