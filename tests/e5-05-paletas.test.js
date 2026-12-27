// @ts-check
/**
 * E5-05: todos los pares texto y fondo de cada paleta incluida pasan el umbral, calculado aquí y no declarado por la propia
 * paleta; y hay una base de partida con variables, tema claro y oscuro y unidades fluidas.
 */
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

import { validarDesignMd } from "../core/diseno/design-md.js";
import { razonContraste } from "../core/diseno/contraste.js";
import { comprobarSitio } from "../core/sitio/comprobar.js";
import { ROOT, leer } from "./d1-ayudas.js";

const BASES = readdirSync(join(ROOT, "design-systems")).sort();
const md = (/** @type {string} */ n) => leer("design-systems", n, "DESIGN.md").replace(/\r\n/g, "\n");

/** Pares que fallan, como texto legible. @param {[string, string, string, string, number][]} pares */
const fallan = (pares) => pares.filter(([, a, , b, m]) => razonContraste(a, b) < m).map(([na, a, nb, b, m]) => `${na} ${a} sobre ${nb} ${b}: ${razonContraste(a, b)} < ${m}`);

describe("E5-05: contraste de los tokens, en claro y oscuro", () => {
  for (const n of BASES) {
    test(n, () => {
      const { tokens } = validarDesignMd(md(n), { modo: "estricto" });
      for (const [tema, c] of /** @type {const} */ ([["claro", tokens.colors], ["oscuro", { ...tokens.colors, ...tokens["colors-dark"] }]])) {
        /** @type {[string, string, string, string, number][]} */ const pares = [];
        for (const f of ["fondo", "superficie"]) {
          for (const t of ["texto", "texto-secundario", "acento", "error", "exito"]) pares.push([t, c[t], f, c[f], 4.5]);
          for (const t of ["borde-campo", "foco"]) pares.push([t, c[t], f, c[f], 3]);
        }
        pares.push(["texto-sobre-acento", c["texto-sobre-acento"], "acento", c.acento, 4.5]);
        assert.deepEqual(fallan(pares), [], tema);
      }
    });
  }
});

describe("E5-05: contraste de la paleta de trabajo escrita en la prosa", () => {
  const conProsa = BASES.filter((n) => /--text-primary\s*:/.test(md(n)));
  test("hay paletas de trabajo que medir", () => assert.ok(conProsa.length >= 5, conProsa.join()));
  for (const n of conProsa) {
    test(n, () => {
      const v = Object.fromEntries([...md(n).matchAll(/--([\w-]+)\s*:\s*(#[0-9A-Fa-f]{6})\b/g)].map((m) => [m[1], m[2]]));
      const nombres = Object.keys(v);
      const fondos = nombres.filter((k) => /^bg-/.test(k));
      const letras = nombres.filter((k) => /^(text-(primary|secondary|muted)|accent|accent-hover|success|warning|error|info)$/.test(k));
      assert.ok(fondos.length >= 2 && letras.length >= 5, `${fondos} / ${letras}`);
      /** @type {[string, string, string, string, number][]} */ const pares = [];
      for (const t of letras) for (const f of fondos) pares.push([t, v[t], f, v[f], 4.5]);
      for (const f of ["accent", "accent-hover"]) pares.push(["text-inverse", v["text-inverse"], f, v[f], 4.5]);
      if (v["accent-subtle"]) pares.push(["accent", v.accent, "accent-subtle", v["accent-subtle"], 4.5]);
      assert.deepEqual(fallan(pares), []);
    });
  }
});

describe("E5-05: base de partida (neutral-modern/base.css)", () => {
  const css = () => leer("design-systems", "neutral-modern", "base.css").replace(/\r\n/g, "\n");
  const variables = (/** @type {string} */ bloque) => Object.fromEntries([...bloque.matchAll(/--color-([\w-]+)\s*:\s*(#[0-9A-Fa-f]{6})/g)].map((m) => [m[1], m[2]]));

  test("sus variables de color son las de los tokens, en claro y en oscuro", () => {
    const { tokens } = validarDesignMd(md("neutral-modern"), { modo: "estricto" });
    const [claro, oscuro] = css().split("@media (prefers-color-scheme: dark)");
    assert.deepEqual(variables(claro), tokens.colors);
    assert.deepEqual(variables(oscuro), tokens["colors-dark"]);
  });
  test("usa unidades fluidas, respeta el movimiento reducido y fuera de las variables no escribe colores", () => {
    const t = css();
    assert.match(t, /clamp\(/);
    assert.match(t, /\drem\b/);
    assert.match(t, /prefers-reduced-motion:\s*reduce/);
    assert.doesNotMatch(t.replace(/--color-[\w-]+\s*:\s*#[0-9A-Fa-f]{6};/g, ""), /#[0-9A-Fa-f]{3,8}\b|\b(rgb|hsl|oklch)a?\(/);
  });
  test("una página que la usa no da avisos frente a su DESIGN.md (salvo la licencia de las fuentes)", () => {
    const raiz = mkdtempSync(join(tmpdir(), "fragua-e505-"));
    try {
      mkdirSync(join(raiz, "web"));
      writeFileSync(join(raiz, "DESIGN.md"), readFileSync(join(ROOT, "design-systems", "neutral-modern", "DESIGN.md")));
      writeFileSync(join(raiz, "web", "base.css"), css());
      writeFileSync(join(raiz, "web", "index.html"), '<!doctype html>\n<html lang="es"><head><title>Base</title><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="stylesheet" href="base.css"></head><body><h1>Base</h1><label for="n">Nombre</label><input id="n"><button>Guardar</button></body></html>\n');
      const r = comprobarSitio(raiz, { sitio: "web" });
      assert.deepEqual(r.errores, []);
      assert.deepEqual(r.avisos.filter((a) => a.codigo !== "fuente_sin_credito"), []);
    } finally { rmSync(raiz, { recursive: true, force: true }); }
  });
});
