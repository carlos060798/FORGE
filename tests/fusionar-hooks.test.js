// @ts-check
/**
 * Spec 2026-12-03-hooks-y-guardian-neutrales (borrador), requisito 003: fusión no destructiva de la configuración de hooks.
 * `fusionarHooks(clave, textoPrevio, orden)` es PURA: añade las entradas de Fragua a lo que la persona ya tenía, es idempotente y
 * actualiza en su sitio una entrada de Fragua previa. No toca el disco: las pruebas pasan textos.
 */
import { test, describe } from "node:test";
import assert from "node:assert/strict";

import { ANFITRIONES_CON_HOOK, PLANTILLAS_HOOKS, fusionarHooks, ordenAutonoma, ordenLegada, hookAutonomo } from "../core/instalacion/hooks-anfitrion.js";

const JSON_HOSTS = ANFITRIONES_CON_HOOK.filter((a) => a !== "opencode");
const orden = (/** @type {string} */ a) => ordenAutonoma(a);

/** Lo que una persona podría tener ya en su archivo de hooks, por herramienta (otro hook suyo, no de Fragua) */
const PROPIO = {
  cursor: { version: 1, hooks: { beforeShellExecution: [{ command: "./mi-script.sh" }], stop: [{ command: "./fin.sh" }] }, propio: true },
  copilot: { version: 1, hooks: { preToolUse: [{ type: "command", bash: "./mio.sh", powershell: "./mio.ps1", timeoutSec: 5 }] }, propio: true },
  gemini: { mcpServers: { demo: { command: "node", args: ["s.js"] } }, context: { fileName: ["AGENTS.md", "GEMINI.md"] }, hooks: { BeforeTool: [{ matcher: "write_file", hooks: [{ name: "mio", type: "command", command: "./mio.sh" }] }] } },
  codex: { hooks: { PreToolUse: [{ matcher: "Bash", hooks: [{ type: "command", command: "./mio.sh", timeout: 10 }] }], SessionStart: [{ hooks: [{ type: "command", command: "./inicio.sh" }] }] } },
  windsurf: { PreToolUse: [{ matcher: "exec", hooks: [{ type: "command", command: "./mio.sh", timeout: 5 }] }], Stop: [{ hooks: [{ type: "command", command: "./fin.sh" }] }] },
  antigravity: { "mi-hook": { enabled: true, PreToolUse: [{ matcher: "run_command", hooks: [{ type: "command", command: "./mio.sh", timeout: 10 }] }] } },
};

/** Todas las cadenas `command`/`bash`/`powershell` de un objeto */
function ordenes(/** @type {any} */ o, /** @type {string[]} */ acc = []) {
  if (Array.isArray(o)) o.forEach((x) => ordenes(x, acc));
  else if (o && typeof o === "object") for (const [k, v] of Object.entries(o)) { if (["command", "bash", "powershell"].includes(k) && typeof v === "string") acc.push(v); else ordenes(v, acc); }
  return acc;
}
const deFragua = (/** @type {string} */ c) => /entrada\.js|guardian evaluar|memoria registrar/.test(c);

describe("CA-003-01: sin archivo previo", () => {
  for (const a of JSON_HOSTS) {
    test(`${a}: devuelve la plantilla y cambiado`, () => {
      const r = fusionarHooks(a, null, orden(a));
      assert.equal(r.error, undefined);
      assert.equal(r.cambiado, true);
      assert.equal(r.texto, PLANTILLAS_HOOKS[a].contenido(orden(a)));
    });
  }
  test("opencode: devuelve el plugin", () => {
    const r = fusionarHooks("opencode", null, orden("opencode"));
    assert.equal(r.cambiado, true);
    assert.match(r.texto, /FraguaGuardian/);
  });
});

describe("CA-003-02: se conserva todo lo previo y se añade lo de Fragua", () => {
  for (const a of Object.keys(PROPIO)) {
    test(`${a}: lo propio sigue y las órdenes de Fragua están`, () => {
      const previo = JSON.stringify(PROPIO[/** @type {keyof typeof PROPIO} */ (a)], null, 2);
      const r = fusionarHooks(a, previo, orden(a));
      assert.equal(r.error, undefined);
      assert.equal(r.cambiado, true);
      const nuevo = JSON.parse(r.texto);
      // todo lo que la persona tenía sigue en su sitio
      const propias = ordenes(JSON.parse(previo));
      const ahora = ordenes(nuevo);
      for (const c of propias) assert.ok(ahora.includes(c), `${a}: se perdió «${c}»`);
      // y están las órdenes de Fragua que da la plantilla
      const deLaPlantilla = ordenes(JSON.parse(PLANTILLAS_HOOKS[a].contenido(orden(a))));
      for (const c of deLaPlantilla) assert.ok(ahora.includes(c), `${a}: falta la orden de Fragua «${c}»`);
      // las claves de primer nivel de la persona
      for (const k of Object.keys(JSON.parse(previo))) assert.ok(k in nuevo, `${a}: se perdió la clave «${k}»`);
    });
  }

  test("gemini: mcpServers y context.fileName intactos", () => {
    const previo = JSON.stringify(PROPIO.gemini);
    const nuevo = JSON.parse(fusionarHooks("gemini", previo, orden("gemini")).texto);
    assert.deepEqual(nuevo.mcpServers, PROPIO.gemini.mcpServers);
    assert.deepEqual(nuevo.context, PROPIO.gemini.context);
    assert.equal(nuevo.hooks.BeforeTool[0].hooks[0].command, "./mio.sh", "su hook sigue primero");
  });

  test("antigravity: el otro hook (`mi-hook`) sigue y Fragua entra como un hook más, con enabled", () => {
    const nuevo = JSON.parse(fusionarHooks("antigravity", JSON.stringify(PROPIO.antigravity), orden("antigravity")).texto);
    assert.deepEqual(nuevo["mi-hook"], PROPIO.antigravity["mi-hook"]);
    const otros = Object.keys(nuevo).filter((k) => k !== "mi-hook");
    assert.equal(otros.length, 1);
    assert.equal(nuevo[otros[0]].enabled, true);
  });

  test("un archivo con BOM se lee", () => {
    const r = fusionarHooks("codex", "﻿" + JSON.stringify(PROPIO.codex), orden("codex"));
    assert.equal(r.error, undefined);
    assert.equal(r.cambiado, true);
  });
});

describe("CA-003-03: idempotente", () => {
  for (const a of JSON_HOSTS) {
    test(`${a}: dos veces da lo mismo y la segunda no cambia`, () => {
      const base = a in PROPIO ? JSON.stringify(PROPIO[/** @type {keyof typeof PROPIO} */ (a)], null, 2) : null;
      const uno = fusionarHooks(a, base, orden(a));
      const dos = fusionarHooks(a, uno.texto, orden(a));
      assert.equal(dos.cambiado, false);
      assert.equal(dos.texto, uno.texto);
    });
  }
  test("opencode: el mismo plugin no cambia", () => {
    const uno = fusionarHooks("opencode", null, orden("opencode"));
    assert.equal(fusionarHooks("opencode", uno.texto, orden("opencode")).cambiado, false);
  });
});

describe("CA-003-04: una entrada de Fragua previa se actualiza, no se duplica", () => {
  for (const a of JSON_HOSTS) {
    test(`${a}: de la orden legada a la autónoma, sin duplicados`, () => {
      const legada = PLANTILLAS_HOOKS[a].contenido(ordenLegada(a));
      const r = fusionarHooks(a, legada, orden(a));
      assert.equal(r.error, undefined);
      const cs = ordenes(JSON.parse(r.texto));
      assert.ok(!cs.some((c) => /guardian evaluar|memoria registrar/.test(c)), `${a}: quedó una orden legada`);
      assert.ok(cs.some((c) => c.includes("entrada.js")), `${a}: no hay orden autónoma`);
      // mismo número de órdenes de Fragua que la plantilla: nada duplicado
      assert.equal(cs.filter(deFragua).length, ordenes(JSON.parse(PLANTILLAS_HOOKS[a].contenido(orden(a)))).filter(deFragua).length, `${a}: duplicados`);
    });
    test(`${a}: con el ancla absoluta pasa a la ruta nueva sin duplicar`, () => {
      const relativa = PLANTILLAS_HOOKS[a].contenido(ordenAutonoma(a));
      const absoluta = ordenAutonoma(a, { anclaje: "absoluto", raiz: "/tmp/proyecto" });
      const r = fusionarHooks(a, relativa, absoluta);
      const cs = ordenes(JSON.parse(r.texto)).filter(deFragua);
      assert.ok(cs.every((c) => c.includes("/tmp/proyecto/.fragua/guardian/entrada.js")), cs.join("\n"));
      assert.equal(cs.length, ordenes(JSON.parse(PLANTILLAS_HOOKS[a].contenido(absoluta))).filter(deFragua).length);
    });
  }

  test("la entrada de Fragua que la persona dejó en medio de las suyas se actualiza en su posición", () => {
    const previo = { hooks: { PreToolUse: [
      { matcher: "Bash", hooks: [{ type: "command", command: "./antes.sh" }] },
      { matcher: ".*", hooks: [{ type: "command", command: "fragua guardian evaluar --anfitrion codex", timeout: 30 }] },
      { matcher: "Edit", hooks: [{ type: "command", command: "./despues.sh" }] },
    ] } };
    const nuevo = JSON.parse(fusionarHooks("codex", JSON.stringify(previo), orden("codex")).texto);
    const grupos = nuevo.hooks.PreToolUse;
    assert.equal(grupos.length, 3);
    assert.equal(grupos[0].hooks[0].command, "./antes.sh");
    assert.match(grupos[1].hooks[0].command, /entrada\.js/);
    assert.equal(grupos[2].hooks[0].command, "./despues.sh");
  });
});

describe("CA-003-05: lo ilegible no se toca", () => {
  const CASOS = /** @type {[string, string][]} */ ([
    ["JSON ilegible", "{ esto no es json"],
    ["la raíz no es un objeto", "[1, 2]"],
    ["la raíz es un número", "42"],
  ]);
  for (const a of JSON_HOSTS) {
    for (const [nombre, texto] of CASOS) {
      test(`${a}: ${nombre}`, () => {
        const r = fusionarHooks(a, texto, orden(a));
        assert.equal(r.cambiado, false);
        assert.equal(r.texto, texto);
        assert.ok(r.error && r.error.length > 5, "debe decir por qué");
      });
    }
  }
  test("hooks que no es un objeto (gemini, codex, cursor, copilot)", () => {
    for (const a of ["gemini", "codex", "cursor", "copilot"]) {
      const texto = JSON.stringify({ hooks: [] });
      const r = fusionarHooks(a, texto, orden(a));
      assert.equal(r.cambiado, false, a);
      assert.equal(r.texto, texto, a);
      assert.ok(r.error, a);
    }
  });
  test("un evento que no es una lista (windsurf, gemini)", () => {
    const w = JSON.stringify({ PreToolUse: { matcher: "x" } });
    assert.ok(fusionarHooks("windsurf", w, orden("windsurf")).error);
    const g = JSON.stringify({ hooks: { BeforeTool: "no" } });
    assert.ok(fusionarHooks("gemini", g, orden("gemini")).error);
  });
  test("antigravity: un hook de la persona que no es un objeto", () => {
    const r = fusionarHooks("antigravity", JSON.stringify({ "mi-hook": 3 }), orden("antigravity"));
    assert.equal(r.cambiado, false);
    assert.ok(r.error);
  });
});

describe("CA-003-06: opencode es un plugin y no se pisa uno ajeno", () => {
  test("uno de Fragua se reemplaza (de la orden relativa a la absoluta)", () => {
    const viejo = hookAutonomo("opencode").contenido;
    const r = fusionarHooks("opencode", viejo, ordenAutonoma("opencode", { anclaje: "absoluto", raiz: "/tmp/p" }));
    assert.equal(r.error, undefined);
    assert.equal(r.cambiado, true);
    assert.match(r.texto, /\/tmp\/p\/\.fragua\/guardian\/entrada\.js/);
  });
  test("uno ajeno no se toca y se dice por qué", () => {
    const ajeno = "export const MiPlugin = async () => ({});\n";
    const r = fusionarHooks("opencode", ajeno, orden("opencode"));
    assert.equal(r.cambiado, false);
    assert.equal(r.texto, ajeno);
    assert.match(String(r.error), /plugin/);
  });
});

describe("CA-003-07: sin adaptador no hay archivo", () => {
  test("una clave sin adaptador devuelve error y no un archivo", () => {
    for (const a of ["kiro", "zed", "goose", "nada"]) {
      let r;
      try { r = fusionarHooks(a, null, "x"); } catch { r = { error: "lanzó" }; }
      assert.ok(r.error, a);
      assert.ok(!r.texto, a);
    }
  });
});
