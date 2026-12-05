// @ts-check
/**
 * La fuente neutral (commands/, skills/, agents/, plantillas/, configuracion-ejemplo/) no usa productos en su camino principal.
 * Spec 2026-12-03-limpieza-de-contenido, R002 (CA-002-01 a CA-002-07) y R003 (CA-003-01 a CA-003-03).
 * Mide texto: no dice que nada funcione en una herramienta (ninguna se probó en real; docs/ANFITRIONES.md).
 */
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import {
  EXCEPCIONES, RAIZ, UMBRAL_POR_ZONA, ZONAS, contarIdsDeModelo, contarMenciones, medirTodo, medirZona, quitarApartadosDeHerramienta, sinZonasPermitidas,
} from "./ayudas/medir-menciones-producto.js";
import { aplicarConstrucciones, CONSTRUCCIONES_CLAUDE } from "../core/instalacion/construcciones-claude.js";

const leer = (r) => readFileSync(join(RAIZ, r), "utf8").replace(/\r\n/g, "\n");
/** Texto del apartado que empieza por `titulo` (hasta el siguiente encabezado del mismo nivel o superior, sin contar los bloques de código). */
const apartado = (texto, titulo) => {
  const re = new RegExp(`^(#{1,6}) ${titulo}(?![\\wáéíóúñ])`);
  /** @type {string[]} */ const salida = [];
  let nivel = 0, enCodigo = false;
  for (const linea of texto.split("\n")) {
    if (/^\s*(```|~~~)/.test(linea)) enCodigo = !enCodigo;
    const h = enCodigo ? null : /^(#{1,6}) \S/.exec(linea);
    if (nivel && h && h[1].length <= nivel) break;
    if (nivel) { salida.push(linea); continue; }
    const e = enCodigo ? null : re.exec(linea);
    if (e) nivel = e[1].length;
  }
  return nivel ? salida.join("\n") : null;
};

describe("R003: el contador", () => {
  test("CA-003-03: detecta un producto en prosa y un id de modelo, y no cuenta lo que está en zona permitida", () => {
    assert.deepEqual(contarMenciones("Abre Claude Code y usa Codex."), { claude: 1, codex: 1 });
    assert.equal(contarIdsDeModelo("usa claude-sonnet-5-5 o gpt-4o"), 2);
    assert.deepEqual(contarMenciones("paginación con cursor y un Cursor real"), { cursor: 1 });
    const texto = ["# Título", "", "Neutral.", "", "## En Codex", "", "Usa Codex aquí y claude-opus-5-5.", "", "### Detalle", "Codex otra vez.", "", "## Otro", "Sin producto."].join("\n");
    assert.deepEqual(contarMenciones(sinZonasPermitidas(texto, "commands/x.md")), {});
    assert.match(quitarApartadosDeHerramienta(texto), /## Otro/);
    assert.deepEqual(contarMenciones(sinZonasPermitidas("---\nname: x\ncompatibility: \"Diseñada para Claude Code\"\n---\ncuerpo", "skills/x/SKILL.md")), {});
    assert.deepEqual(contarMenciones(sinZonasPermitidas("Todo sobre Claude Code", "skills/x/references/en-claude-code.md")), {});
    assert.deepEqual(contarMenciones(sinZonasPermitidas("Todo sobre Claude Code", "skills/x/references/otra.md")), { claude: 1 });
    // un encabezado dentro de un bloque de código no cierra el apartado
    assert.deepEqual(contarMenciones(sinZonasPermitidas("## En Codex\n```\n# comentario\n```\nCodex\n## Fin", "commands/x.md")), {});
  });

  test("CA-003-01: mide las cinco zonas con sus cifras", () => {
    const zonas = medirTodo();
    assert.deepEqual(zonas.map((z) => z.zona), [...ZONAS]);
    for (const z of zonas) assert.ok(z.archivos > 0 && Number.isInteger(z.fuera) && Number.isInteger(z.dentro), z.zona);
  });
});

describe("R002: cero menciones fuera de las zonas permitidas", () => {
  for (const zona of ZONAS) {
    test(`CA-002-01: ${zona} supera su umbral (${UMBRAL_POR_ZONA[zona]}) solo si hay menciones fuera de «En <herramienta>», references/en-*, compatibility y excepciones`, () => {
      const m = medirZona(zona);
      assert.ok(m.fuera <= UMBRAL_POR_ZONA[zona], `${zona}: ${m.fuera} menciones fuera de zona permitida: ${JSON.stringify(m.detalle)}`);
    });
  }

  test("CA-002-01: cada excepción por archivo existe, declara su motivo y todavía tiene menciones", () => {
    const usadas = new Set(ZONAS.flatMap((z) => medirZona(z).excepcionesUsadas));
    for (const [ruta, motivo] of Object.entries(EXCEPCIONES)) {
      assert.ok(existsSync(join(RAIZ, ruta)), `${ruta} no existe`);
      assert.ok(motivo.length >= 20, `${ruta}: motivo`);
      assert.ok(usadas.has(ruta), `${ruta}: ya no tiene menciones, quítala de EXCEPCIONES`);
    }
  });

  test("CA-002-02: ningún id de modelo concreto fuera de apartados de herramienta en comandos, skills, agentes y plantillas", () => {
    for (const zona of ["commands", "skills", "agents", "plantillas"]) assert.equal(medirZona(zona).idsDeModelo, 0, zona);
  });

  test("CA-002-03: sdd.configurar explica el esfuerzo de forma neutral y lo concreto va por herramienta, con lo no confirmado dicho", () => {
    const md = leer("commands/sdd.configurar.md");
    const neutral = sinZonasPermitidas(md, "commands/sdd.configurar.md");
    assert.match(neutral, /esfuerzo|razonamiento/i);
    assert.doesNotMatch(neutral, /\/effort|CLAUDE_CODE_EFFORT_LEVEL|model_reasoning_effort/);
    assert.match(apartado(md, "En Claude Code") ?? "", /\/effort/);
    assert.match(apartado(md, "En Codex") ?? "", /model_reasoning_effort/);
    const resto = apartado(md, "En Gemini CLI") ?? apartado(md, "En Antigravity") ?? "";
    assert.match(resto, /sin confirmar/i);
  });

  test("CA-002-04: ningún comando ni plantilla habla de CLAUDE.md fuera de un apartado de herramienta", () => {
    for (const f of ["commands/sdd.comprimir.md", "commands/sdd.mapear.md", "commands/sdd.constitucion.md", "plantillas/simbolos-mapa.md", "plantillas/job-story-mejorar-prompt.md"]) {
      assert.doesNotMatch(sinZonasPermitidas(leer(f), f), /CLAUDE\.md|Claude/, f);
    }
    assert.match(leer("commands/sdd.comprimir.md"), /archivo de instrucciones de tu herramienta \(`AGENTS\.md`, `CLAUDE\.md`, `GEMINI\.md`\)/);
  });

  test("CA-002-05: crear-mcp, exportar y la plantilla del servidor MCP dan la instalación por herramienta con las órdenes confirmadas", () => {
    const mcp = leer("commands/sdd.crear-mcp.md");
    assert.match(apartado(mcp, "En Codex") ?? "", /codex mcp add/);
    assert.match(apartado(mcp, "En Gemini CLI") ?? "", /gemini mcp add/);
    assert.match(apartado(mcp, "En Claude Code") ?? "", /claude mcp add/);
    assert.match(apartado(mcp, "En Antigravity") ?? "", /mcp_config\.json/);
    const plantilla = leer("plantillas/mcp-server.md");
    assert.match(apartado(plantilla, "En Codex") ?? "", /codex mcp add/);
    assert.match(apartado(plantilla, "En Claude Code") ?? "", /claude mcp add/);
    assert.doesNotMatch(sinZonasPermitidas(leer("commands/sdd.exportar.md"), "commands/sdd.exportar.md"), /Claude/);
  });

  test("CA-002-06: effort-router y cache-audit: compatibility honesto, resumen neutral, detalles en references/en-claude-code.md", () => {
    for (const n of ["effort-router", "cache-audit"]) {
      const md = leer(`skills/${n}/SKILL.md`);
      assert.match(md, /^compatibility: .*Claude Code/m, n);
      assert.ok(existsSync(join(RAIZ, "skills", n, "references", "en-claude-code.md")), `${n}: falta references/en-claude-code.md`);
      assert.match(md, /\]\(references\/en-claude-code\.md\)/, `${n}: no enlaza los detalles de Claude Code`);
      assert.deepEqual(contarMenciones(sinZonasPermitidas(md, `skills/${n}/SKILL.md`)), {}, `${n}: menciona productos en SKILL.md`);
      const cuerpo = md.split(/\n---\n/)[1] ?? "";
      const primerProcedimiento = cuerpo.search(/^## /m);
      assert.ok(primerProcedimiento > 80, `${n}: debe abrir con un resumen neutral antes del primer encabezado de apartado`);
    }
  });

  test("CA-002-07: el catálogo quita el apartado «En Claude Code» de lo que se instala fuera de Claude Code y conserva los demás", () => {
    assert.ok(CONSTRUCCIONES_CLAUDE.some((c) => c.id === "apartado-claude-code"));
    const t = "# Cmd\n\nNeutral.\n\n## En Claude Code\n\nUsa `/effort high`.\n\n## En Codex\n\nUsa model_reasoning_effort.\n";
    const salida = aplicarConstrucciones(t, { prefijo: "$", comandos: [] });
    assert.doesNotMatch(salida, /En Claude Code|effort high|tu herramienta de código/);
    assert.match(salida, /## En Codex/);
    assert.match(salida, /Neutral\./);
    assert.equal(CONSTRUCCIONES_CLAUDE.at(-1)?.id, "claude-code");
  });
});
