// @ts-check
/**
 * Red de seguridad de release.
 *
 * Estos tests existen para que los bugs bloqueantes detectados en v2.6.0 NO
 * vuelvan a colarse. Cada bloque corresponde a un bug real:
 *
 *  1. La plantilla settings.json que copia el CLI debe existir donde el CLI la busca.
 *  2. El mapper ejecutable referenciado por /sdd.construir debe existir y cargar.
 *  3. Ningún comando debe invocar rutas inexistentes tipo `node sdd-lite/...`.
 *  4. Cada comando declarado en plugin.json debe tener su archivo .md.
 *  5. La clave del MCP usada en los comandos debe coincidir con .mcp.json.
 *  6. Los archivos listados en package.json `files[]` deben existir.
 */

import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT, mdFiles, readFile } from "./helpers.js";
import { motivoDeOmision } from "../scripts/copia-publica.mjs";
import { PERFILES } from "../core/enrutador/perfiles.js";

// ─── 1. Plantilla settings.json donde el CLI la busca ────────────────────────

describe("release-safety — plantilla settings.json del CLI", () => {
  // copiarSettings() vive en cli/comandos/instalar.js desde la partición de cli/index.js
  const cli = readFile(join(ROOT, "cli", "comandos", "instalar.js"));

  test("el CLI (cli/comandos/instalar.js) busca settings.json en una ruta que existe", () => {
    // El CLI ya no lleva la ruta escrita: la toma de `hooks.plantillaPaquete` del perfil de cada herramienta
    assert.match(cli, /p\.hooks\?\.plantillaPaquete/, "copiarSettings() debe leer la plantilla del perfil");
    const plantillas = Object.values(PERFILES).map((p) => p.hooks?.plantillaPaquete).filter(Boolean);
    assert.ok(plantillas.length > 0, "ningún perfil declara una plantilla de configuración del paquete");
    for (const plantilla of plantillas) {
      const ruta = join(ROOT, ...String(plantilla).split("/"));
      assert.ok(existsSync(ruta), `El CLI copia la plantilla desde ${ruta} pero ese archivo no existe`);
    }
  });
});

// ─── 2. Mapper ejecutable de /sdd.construir ──────────────────────────────────

describe("release-safety — mapper IR→spec", () => {
  test("core/ir-to-spec-mapper.js existe y exporta mapIRToSpec", async () => {
    const ruta = join(ROOT, "core", "ir-to-spec-mapper.js");
    assert.ok(existsSync(ruta), "Falta core/ir-to-spec-mapper.js (lo usa /sdd.construir)");
    const mod = await import("../core/ir-to-spec-mapper.js");
    assert.equal(typeof mod.mapIRToSpec, "function", "El mapper no exporta mapIRToSpec");
  });
});

// ─── 3. Ningún comando invoca rutas `sdd-lite/...` ejecutables ───────────────

describe("release-safety — comandos sin rutas ejecutables rotas", () => {
  for (const file of mdFiles("commands")) {
    test(`${file.split(/[\\/]/).pop()} no ejecuta 'node sdd-lite/...'`, () => {
      const c = readFileSync(file, "utf8");
      assert.ok(
        !/node\s+sdd-lite\//.test(c),
        "Referencia a 'node sdd-lite/...' (carpeta inexistente). Usa $CLAUDE_PLUGIN_ROOT/core/"
      );
    });
  }
});

// ─── 4. Cada comando de plugin.json tiene su .md ─────────────────────────────

describe("release-safety — plugin.json ↔ commands/ y agents/", () => {
  const plugin = JSON.parse(readFile(join(ROOT, ".claude-plugin", "plugin.json")));
  // Desde la spec 2026-12-01-independencia-del-anfitrion, `commands` es la carpeta y `agents` la lista de archivos (referencia oficial).
  for (const ruta of [...(plugin.commands || []), ...(plugin.agents || []), ...(plugin.skills || [])]) {
    test(`la ruta declarada '${ruta}' existe`, () => {
      assert.ok(existsSync(join(ROOT, ruta)), `plugin.json declara '${ruta}' pero no existe`);
    });
  }
});

// ─── 5. El MCP de navegador que usa sdd.qa.md es opcional y está en el ejemplo ─

describe("release-safety — clave del MCP coherente", () => {
  const opcionales = JSON.parse(readFile(join(ROOT, "configuracion-ejemplo", "mcp-opcionales.json")));
  const claves = Object.keys(opcionales.mcpServers || {});

  test("sdd.qa.md remite al ejemplo opcional, que declara el servidor de navegador que nombra", () => {
    const qa = readFile(join(ROOT, "commands", "sdd.qa.md"));
    assert.match(qa, /mcp-opcionales\.json/, "sdd.qa.md debe remitir a configuracion-ejemplo/mcp-opcionales.json");
    assert.ok(claves.includes("playwright"), `el ejemplo opcional declara: ${claves.join(", ")}`);
  });
});

// ─── 6. files[] de package.json existen ──────────────────────────────────────

describe("release-safety — package.json files[] existen", () => {
  const pkg = JSON.parse(readFile(join(ROOT, "package.json")));
  // Las entradas con "!" excluyen un archivo: lo que importa es que exista el archivo que excluyen. Si la copia pública no lo
  // lleva (docs/no-publicables.txt), no hay nada que excluir y se omite diciéndolo; fuera de una copia marcada se exige.
  for (const entry of pkg.files || []) {
    const omitir = entry.startsWith("!") ? motivoDeOmision(ROOT, entry.slice(1)) : null;
    test(`files[] incluye '${entry}' y existe`, { skip: omitir ?? false }, () => {
      const ruta = join(ROOT, entry.replace(/^!/, "").replace(/\/$/, ""));
      assert.ok(existsSync(ruta), `package.json files[] lista '${entry}' pero no existe`);
    });
  }
});
