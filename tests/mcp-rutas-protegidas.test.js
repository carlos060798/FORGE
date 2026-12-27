// @ts-check
/**
 * Borrador 2026-12-08-fragua-2-aplicables-ya, AY-04: el servidor MCP (perfil `completo`) aplica las rutas
 * protegidas del proyecto (`protecciones.no_tocar_archivos` de .sdd/sdd.config.yaml) al escribir y al leer,
 * con el mismo lector que usa `verificar`, y falla cerrado si no puede leer esa lista.
 */
import { test, after } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { herramientasDelPerfil } from "../core/mcp/servidor.js";

/** @type {string[]} */ const carpetas = [];
after(() => { for (const c of carpetas) try { rmSync(c, { recursive: true, force: true }); } catch { /* temporal */ } });

function proyecto(/** @type {string} */ config) {
  const cwd = mkdtempSync(join(tmpdir(), "fragua-mcp-protegidas-"));
  carpetas.push(cwd);
  mkdirSync(join(cwd, ".sdd"), { recursive: true });
  mkdirSync(join(cwd, "src", "secreto"), { recursive: true });
  writeFileSync(join(cwd, "src", "secreto", "clave.js"), "export const x = 1;\n");
  writeFileSync(join(cwd, ".sdd", "sdd.config.yaml"), config);
  const casa = join(cwd, "casa");
  mkdirSync(casa);
  const env = { HOME: casa, USERPROFILE: casa, LOCALAPPDATA: casa, APPDATA: casa, XDG_STATE_HOME: casa };
  const hs = herramientasDelPerfil({ cwd, perfil: "completo", env });
  const h = (/** @type {string} */ n) => /** @type {any} */ (hs.find((x) => x.name === n));
  return { cwd, escribir: h("escribir_archivo"), leer: h("leer_archivo") };
}

const PROTEGIDA = 'protecciones:\n  no_tocar_archivos:\n    - "src/secreto/**"\n';

test("escribir por MCP en una ruta protegida se rechaza y el archivo no cambia", async () => {
  const p = proyecto(PROTEGIDA);
  const r = await p.escribir.ejecutar({ ruta: "src/secreto/clave.js", contenido: "cambiado\n" });
  assert.equal(r.error, true, r.texto);
  assert.equal(readFileSync(join(p.cwd, "src", "secreto", "clave.js"), "utf8"), "export const x = 1;\n");
  const fuera = await p.escribir.ejecutar({ ruta: "src/libre.js", contenido: "ok\n" });
  assert.notEqual(fuera.error, true, fuera.texto);
});

test("leer por MCP una ruta protegida también se rechaza", async () => {
  const p = proyecto(PROTEGIDA);
  const r = await p.leer.ejecutar({ ruta: "src/secreto/clave.js" });
  assert.equal(r.error, true, r.texto);
  assert.doesNotMatch(r.texto, /export const x/);
});

test("si la lista no se puede leer, no se escribe ni se lee nada (falla cerrado)", async () => {
  const p = proyecto("protecciones:\n  no_tocar_archivos: src/secreto/**\n    - algo\n");
  const e = await p.escribir.ejecutar({ ruta: "src/libre.js", contenido: "ok\n" });
  assert.equal(e.error, true, e.texto);
  assert.equal(existsSync(join(p.cwd, "src", "libre.js")), false);
  const l = await p.leer.ejecutar({ ruta: "src/secreto/clave.js" });
  assert.equal(l.error, true, l.texto);
  assert.match(e.texto, /rutas protegidas/);
});
