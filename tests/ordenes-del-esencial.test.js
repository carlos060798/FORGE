// @ts-check
/**
 * Spec 2026-12-02-skills-y-comandos-que-no-danan, R002 (hallazgo H05): sobre instalaciones reales con el perfil por defecto
 * (esencial), toda orden que un comando instalado cite como destino está instalada o figura en su apartado «Órdenes fuera del
 * perfil esencial», con cómo instalarla. Mide texto: no mide que el modelo lo siga.
 */
import { test, describe, before } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { PERFILES } from "../core/instalacion/perfiles.js";
import { ROOT, forge } from "./instalacion-ayudas.js";
import { temporal } from "./ayudas/guiones-falsos.js";

const COMANDOS = new Set(readdirSync(join(ROOT, "commands")).filter((f) => f.endsWith(".md")).map((f) => f.slice(0, -3)));
const ESENCIAL = /** @type {string[]} */ ([...(PERFILES.esencial.comandos ?? [])]);
export const APARTADO = "## Órdenes fuera del perfil esencial";

/** Órdenes (nombre de comando) que un texto cita como destino, en cualquiera de las formas de invocar, incluidos los traspasos. */
export function ordenesCitadasComoDestino(entrada) {
  // La nota de anfitrión que antepone la instalación explica cómo se escriben las órdenes: no manda a ninguna
  const texto = entrada.replace(/^> \*\*Nota de anfitrión[^\n]*\n(?:>[^\n]*\n)*/m, "");
  /** @type {Set<string>} */ const salida = new Set();
  const sumar = (/** @type {string} */ n) => { const c = n.replace(/^sdd[-:]/, "sdd."); if (COMANDOS.has(c)) salida.add(c); };
  // `/sdd.x`, `$sdd-x`, `/sdd:x`, `sdd-x` (nombre de skill)
  for (const m of texto.matchAll(/(?<![\w.\\-])[/$]?(sdd[.:-][a-z0-9áéíóúñ-]+?)(?![a-z0-9áéíóúñ-]|\.[a-z])/g)) sumar(m[1]);
  // el hub, sin sufijo: `/sdd`, `$sdd`, «la skill `sdd`»
  for (const _ of texto.matchAll(/(?<![\w./\\-])[/$]sdd(?![\w:-]|\.\w)|skill `sdd`/g)) salida.add("sdd");
  // traspasos de la cabecera
  for (const m of texto.matchAll(/(?:comando:\s*|forge-handoffs:\s*"[^"]*?)(sdd[.\w-]*)/g)) sumar(m[1].replace(/\.$/, ""));
  for (const m of texto.matchAll(/forge-handoffs:\s*"([^"]*)"/g)) for (const n of m[1].split(",")) sumar(n.trim());
  return salida;
}

/** @param {string} texto */
export function apartado(texto) {
  const i = texto.indexOf(APARTADO);
  if (i < 0) return "";
  const resto = texto.slice(i + APARTADO.length);
  const fin = resto.search(/^## /m);
  return fin < 0 ? resto : resto.slice(0, fin);
}

/** Dónde deja cada herramienta el comando instalado. */
const DESTINOS = {
  claude: (/** @type {string} */ c) => `.claude/commands/${c}.md`,
  codex: (/** @type {string} */ c) => `.agents/skills/${c.replace(".", "-")}/SKILL.md`,
  gemini: (/** @type {string} */ c) => (c.startsWith("sdd.") ? `.gemini/commands/sdd/${c.slice(4)}.toml` : `.gemini/commands/${c}.toml`),
};

test("la detección ve las formas de invocar y no confunde rutas", () => {
  assert.deepEqual([...ordenesCitadasComoDestino("usa /sdd.aclarar, $sdd-checklist y /sdd:verificar.")].sort(), ["sdd.aclarar", "sdd.checklist", "sdd.verificar"]);
  assert.deepEqual([...ordenesCitadasComoDestino("mira .sdd/arquitectura y sdd.config.yaml y /sdd.config.yaml")], []);
  assert.deepEqual([...ordenesCitadasComoDestino("delega a `/sdd [x]`")], ["sdd"]);
  assert.deepEqual([...ordenesCitadasComoDestino("    comando: sdd.aclarar\n")], ["sdd.aclarar"]);
});

for (const [clave, ruta] of Object.entries(DESTINOS)) {
  describe(`R002: perfil esencial instalado para ${clave}`, () => {
    /** @type {string} */ let proyecto;
    before(() => {
      proyecto = temporal(`fragua-esencial-${clave}-`);
      const r = forge(proyecto, temporal("fragua-esencial-h-"), "init", ...(clave === "claude" ? [] : ["--integracion", clave]));
      assert.equal(r.status, 0, r.salida);
    }, { timeout: 200_000 });

    test("se instalan exactamente los comandos del esencial (el número no cambia)", () => {
      assert.equal(ESENCIAL.length, 6);
      for (const c of ESENCIAL) assert.ok(existsSync(join(proyecto, ruta(c))), ruta(c));
      assert.ok(!existsSync(join(proyecto, ruta("sdd.verificar"))));
    });

    for (const comando of ESENCIAL) {
      test(`CA-002-01: ${comando} no manda a una orden ausente sin decir cómo instalarla`, () => {
        const texto = readFileSync(join(proyecto, ruta(comando)), "utf8").replace(/\r\n/g, "\n").replaceAll("\\n", "\n").replaceAll('\\"', '"');
        const ausentes = [...ordenesCitadasComoDestino(texto)].filter((c) => !ESENCIAL.includes(c)).sort();
        if (!ausentes.length) return;
        const seccion = apartado(texto);
        assert.ok(seccion, `${comando} cita ${ausentes.join(", ")} y no tiene el apartado «${APARTADO}»`);
        assert.match(seccion, /--ruta tecnico/, `${comando}: el apartado no dice cómo instalarlas`);
        const declaradas = ordenesCitadasComoDestino(seccion);
        assert.deepEqual(ausentes.filter((c) => !declaradas.has(c)), [], `${comando}: faltan en el apartado`);
      });
    }
  });
}

describe("CA-002-02: la puerta de entrada resuelve con lo instalado", () => {
  const forgeMd = readFileSync(join(ROOT, "commands", "forge.md"), "utf8").replace(/\r\n/g, "\n");
  const filas = apartado(forgeMd).split("\n");
  const fila = (/** @type {string} */ c) => filas.find((l) => l.startsWith(`| \`/${c}\``)) ?? "";

  test("pide comprobar si la orden está instalada antes de enrutar", () => {
    const antes = forgeMd.slice(0, forgeMd.indexOf("## PASO 2"));
    assert.match(antes, /instalad/i);
    assert.match(antes, /Órdenes fuera del perfil esencial/);
  });

  test("el sitio sencillo, la idea nueva y la ayuda tienen salida sin órdenes ausentes", () => {
    assert.match(fila("sdd.crear-app"), /camino ligero/i);
    assert.match(forgeMd, /### Camino ligero[\s\S]*comprobar-sitio [^\n]*--registrar[\s\S]*--pruebas-manuales[\s\S]*confirmaci[oó]n expl[ií]cita/i);
    assert.match(fila("sdd.interpretar"), /\/sdd\.especificar/);
    assert.ok(fila("sdd.ayuda"), "falta la fila de ayuda");
    // La skill de despliegue tampoco viene en la instalación por defecto: la salida no puede depender de ella
    assert.doesNotMatch(fila("sdd.desplegar"), /vercel/i);
    assert.match(fila("sdd.desplegar"), /confirmación explícita/);
    assert.match(fila("sdd.verificar"), /fragua verificar/);
    assert.match(fila("sdd.configurar"), /fragua config/);
  });

  test("ya no delega en el hub sin condición", () => {
    assert.doesNotMatch(forgeMd, /Toda la lógica de enrutamiento la maneja `\/sdd`/);
    assert.doesNotMatch(forgeMd, /^Para todo lo demás, delega a `\/sdd /m);
  });
});
