// @ts-check
/**
 * Guía y ejemplos de despliegue del servidor MCP (spec 2026-12-02-mcp-desplegable, requisito 005). Solo lee archivos: no
 * construye imágenes ni arranca servicios (lo que se probó a mano está en verificacion.md).
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { leerArgumentosMcp } from "../core/mcp/argumentos.js";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const leer = (/** @type {string} */ r) => readFileSync(join(RAIZ, r), "utf8").replaceAll("\r\n", "\n");
const DIR = "configuracion-ejemplo/despliegue";

test("CA-005-01: la guía cubre proxy TLS, servicio, contenedor, Docker para verificar y lo no probado", () => {
  const guia = leer("docs/DESPLIEGUE.md");
  for (const patron of [/proxy/i, /TLS/, /nginx|Caddy/, /systemd/, /Dockerfile/, /verificar.{0,80}Docker|Docker.{0,80}verificar/is, /## .*no se prob/i, /OAuth/, /--host-permitido/, /32 caracteres/]) {
    assert.match(guia, patron, String(patron));
  }
  assert.match(leer("docs/servidor-mcp.md"), /\]\(DESPLIEGUE\.md[)#]/);
  for (const [, destino] of guia.matchAll(/\]\(((?!https?:|#)[^)#\s]+)(?:#[^)]*)?\)/g)) {
    assert.ok(existsSync(join(RAIZ, "docs", destino)), `enlace roto: ${destino}`);
  }
});

test("CA-005-02: el ejemplo de contenedor corre sin privilegios, sin secretos y con opciones que existen", () => {
  const dockerfile = leer(`${DIR}/Dockerfile`);
  const usuarios = [...dockerfile.matchAll(/^USER\s+(\S+)/gm)].map((m) => m[1]);
  assert.ok(usuarios.length > 0, "falta USER");
  assert.doesNotMatch(usuarios[usuarios.length - 1], /^(root|0)(:|$)/);
  assert.doesNotMatch(dockerfile, /FRAGUA_MCP_TOKEN[= ]+\S/, "ningún secreto en la imagen");
  const orden = /^(?:ENTRYPOINT|CMD)\s+(\[.*"mcp".*\])$/m.exec(dockerfile);
  assert.ok(orden, "la orden de arranque en forma de lista");
  const args = JSON.parse(orden[1]);
  const a = leerArgumentosMcp(args.slice(args.indexOf("mcp") + 1));
  assert.ok(a.ok === true, JSON.stringify(a));
  assert.equal(a.ok && a.transporte, "http");
  assert.ok(existsSync(join(RAIZ, DIR, "Dockerfile.dockerignore")), "el contexto de construcción excluye lo que no hace falta");
});

test("CA-005-02: el ejemplo de servicio no es root, no lleva secretos y usa opciones que existen", () => {
  const unidad = leer(`${DIR}/fragua-mcp.service`);
  const usuario = /^User=(\S+)$/m.exec(unidad);
  assert.ok(usuario && !/^(root|0)$/.test(usuario[1]), "User= sin privilegios");
  assert.match(unidad, /^EnvironmentFile=/m);
  assert.doesNotMatch(unidad, /FRAGUA_MCP_TOKEN=\S/);
  const orden = /^ExecStart=(.+)$/m.exec(unidad.replace(/\\\n\s*/g, ""));
  assert.ok(orden);
  const partes = orden[1].trim().split(/\s+/);
  const a = leerArgumentosMcp(partes.slice(partes.indexOf("mcp") + 1));
  assert.ok(a.ok === true, JSON.stringify(a));
  assert.equal(a.ok && a.transporte, "http");
  const variables = leer(`${DIR}/fragua-mcp.env.ejemplo`);
  assert.match(variables, /^FRAGUA_MCP_TOKEN=$/m, "el ejemplo deja el secreto vacío");
});
