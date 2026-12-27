// @ts-check
/**
 * Spec 2026-11-29-camino-ligero-sitio-estatico, RF-001 (CA-001-01 a CA-001-04).
 * Un sitio estático se reconoce, no le quita el proyecto a un proyecto con código y `forge run` no lanza ningún ejecutor.
 */
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { detectStack } from "../core/stack-detector.js";
import { comprobarProyecto } from "../core/sandbox/preparar-imagen.js";

/** @param {Record<string,string>} archivos */
function carpeta(archivos) {
  const d = mkdtempSync(join(tmpdir(), "fragua-det-"));
  for (const [n, c] of Object.entries(archivos)) writeFileSync(join(d, n), c);
  return d;
}

describe("detección del sitio estático (RF-001)", () => {
  test("CA-001-01: una página de inicio sin ningún manifiesto es un sitio estático con confianza alta", () => {
    const d = carpeta({ "index.html": "<!doctype html><title>x</title>" });
    try {
      const s = detectStack(d);
      assert.equal(s.lenguaje, "estatico");
      assert.equal(s.confianza, "alta");
      assert.ok(s.señales.some((x) => /index\.html/.test(x)), s.señales.join(" | "));
    } finally { rmSync(d, { recursive: true, force: true }); }
  });

  test("CA-001-02: con un manifiesto reconocido la detección es la de siempre", () => {
    const d = carpeta({ "index.html": "<!doctype html>", "package.json": "{}" });
    try { assert.equal(detectStack(d).lenguaje, "javascript"); } finally { rmSync(d, { recursive: true, force: true }); }
    const p = carpeta({ "index.html": "<!doctype html>", "requirements.txt": "flask\n" });
    try { assert.equal(detectStack(p).lenguaje, "python"); } finally { rmSync(p, { recursive: true, force: true }); }
  });

  test("CA-001-03: sin página de inicio y sin manifiesto sigue siendo desconocida", () => {
    const d = carpeta({ "notas.txt": "hola" });
    try { assert.equal(detectStack(d).lenguaje, "unknown"); } finally { rmSync(d, { recursive: true, force: true }); }
  });

  test("CA-001-04: forge run no ejecuta nada en un sitio estático: no hay imagen para él", () => {
    const d = carpeta({ "index.html": "<!doctype html>" });
    try {
      assert.match(String(comprobarProyecto(d, detectStack(d).lenguaje, "")), /no cubre todavía proyectos en "estatico"/);
    } finally { rmSync(d, { recursive: true, force: true }); }
  });
});
