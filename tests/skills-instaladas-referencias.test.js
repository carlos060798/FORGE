// @ts-check
/**
 * Spec 2026-12-02-skills-y-comandos-que-no-danan, R006 (hallazgo H15, parte de skills y comandos): sobre una instalación real
 * (`fragua init --integracion codex --perfil completo` en un directorio temporal), ningún enlace relativo está roto, toda ruta
 * citada del paquete o de la propia skill existe, no hay rutas de la máquina de nadie ni órdenes que solo existen en el
 * repositorio sin decirlo. Lee texto: no ejecuta ninguna skill.
 */
import { test, describe, before } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";

import { ROOT, forge } from "./instalacion-ayudas.js";
import { temporal } from "./ayudas/guiones-falsos.js";

/** @param {string} dir @returns {string[]} */
const archivos = (dir) => (existsSync(dir) ? readdirSync(dir).flatMap((n) => (statSync(join(dir, n)).isDirectory() ? archivos(join(dir, n)) : [join(dir, n)])) : []);

/** @type {string} */ let proyecto;
/** @type {{ ruta: string, absoluta: string, texto: string }[]} */ let instalados;

before(() => {
  proyecto = temporal("fragua-refs-");
  const r = forge(proyecto, temporal("fragua-refs-h-"), "init", "--integracion", "codex", "--perfil", "completo");
  assert.equal(r.status, 0, r.salida);
  instalados = [...archivos(join(proyecto, ".agents", "skills")), ...archivos(join(proyecto, ".codex", "agents"))]
    .map((f) => ({ absoluta: f, ruta: relative(proyecto, f).replaceAll("\\", "/"), texto: readFileSync(f, "utf8").replace(/\r\n/g, "\n") }));
}, { timeout: 200_000 });

/** @param {(a: { ruta: string, absoluta: string, texto: string }, linea: string, i: number, lineas: string[]) => string[]} f */
const porLinea = (f) => instalados.flatMap((a) => a.texto.split("\n").flatMap((l, i, todas) => f(a, l, i, todas).map((x) => `${a.ruta}:${i + 1}: ${x}`)));

describe("R006: lo instalado no cita lo que no existe", () => {
  test("hay skills instaladas de verdad (propias, de comandos y roles)", () => {
    assert.ok(instalados.filter((a) => a.ruta.endsWith("SKILL.md")).length > 70, String(instalados.length));
  });

  test("CA-006-01: ningún enlace relativo roto", () => {
    /** @type {string[]} */ const rotos = [];
    for (const a of instalados.filter((x) => x.ruta.endsWith(".md"))) {
      const sinCodigo = a.texto.replace(/```[\s\S]*?```/g, "").replace(/`[^`\n]*`/g, "");
      for (const m of sinCodigo.matchAll(/\]\(([^)\s]+)\)/g)) {
        const destino = m[1].split("#")[0];
        if (!destino || /^(?:[a-z]+:|\/\/)/i.test(destino)) continue;
        if (!existsSync(resolve(dirname(a.absoluta), destino))) rotos.push(`${a.ruta}: ${m[1]}`);
      }
    }
    assert.deepEqual(rotos, []);
  });

  test("CA-006-02: ninguna ruta de la máquina de nadie ni del árbol antiguo del repositorio", () => {
    assert.deepEqual(porLinea((_a, l) => (/[A-Za-z]:\\{1,2}Users\\|\/c\/Users\/|\bsdd-lite\//i.test(l) ? [l.trim().slice(0, 120)] : [])), []);
  });

  test("CA-006-02: una orden que solo existe en el repositorio del paquete se declara como tal", () => {
    assert.deepEqual(porLinea((_a, l, i, todas) => {
      if (!/\bnode (?:\.\/)?(?:cli|scripts)\//.test(l)) return [];
      return /repositorio de Fragua/i.test(todas.slice(Math.max(0, i - 8), i + 3).join("\n")) ? [] : [l.trim()];
    }), []);
  });

  test("CA-006-01: nadie manda ejecutar un guion por una ruta que solo vale en el repositorio", () => {
    assert.deepEqual(porLinea((_a, l) => (/(?:\bbash\s+"?|^\s*)(?:\.\/)?skills\/[\w-]+\/\S*\.sh/.test(l) ? [l.trim()] : [])), []);
  });

  test("CA-006-01: toda ruta del paquete citada con su raíz existe", () => {
    assert.deepEqual(porLinea((_a, l) => [...l.matchAll(/\$\(fragua ruta-paquete\)\/([^\s"'`)\]},;:]+)/g)]
      .map((m) => m[1].replace(/\.+$/, ""))
      .filter((r) => !/[$<[{*]/.test(r) && !existsSync(join(ROOT, r)))
      .map((r) => `no existe en el paquete: ${r}`)), []);
  });

  test("CA-006-01: las carpetas del paquete no se citan sin su raíz", () => {
    // Las rutas entre comillas simples de \`delPaquete(...)\` (guion de \`sdd.exportar\`) se resuelven contra la raíz: las prueba su ejecución
    assert.deepEqual(porLinea((_a, l) => (/\bdelPaquete\(|^\s+'[\w/.-]+', /.test(l) ? [] : [...l.matchAll(/(?<![\w/}\]).-])(?:configuracion-ejemplo|craft)\/[\w.-]+\.\w+/g)].map((m) => m[0]))), []);
  });

  test("CA-006-01: los guiones que una skill cita como suyos existen en su carpeta", () => {
    assert.deepEqual(porLinea((a, l, i, todas) => {
      const skill = /^\.agents\/skills\/([\w-]+)\//.exec(a.ruta)?.[1];
      if (!skill || /repositorio de Fragua/i.test(todas.slice(Math.max(0, i - 8), i + 3).join("\n"))) return [];
      return [...l.matchAll(/(?<!ruta-paquete\)\/[\w./-]{0,60})\bscripts\/([\w.-]+\.(?:sh|js|mjs|py))\b/g)]
        .filter((m) => !existsSync(join(proyecto, ".agents", "skills", skill, "scripts", m[1])))
        .map((m) => `scripts/${m[1]} no está en la skill`);
    }), []);
  });
});
