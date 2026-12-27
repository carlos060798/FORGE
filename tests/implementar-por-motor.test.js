// @ts-check
/**
 * Especificación 2026-11-27-implementar-por-motor.
 *
 * Qué verifica:
 *  1. `commands/sdd.implementar.md` invoca `fragua run` / `fragua resume` y decide por el código de salida
 *     (0, 1, 3, 4; cualquier otro, fallo) con la misma tabla que `SALIDA` del motor. Una rama por código,
 *     ejecutada con un doble de la orden, sin modelo ni red.
 *  2. Toda ruta con prefijo `core/` citada en `commands/*.md` existe (el caso `core/ir.types.ts`).
 *  3. Toda orden `fragua <x>` / `forge <x>` citada en commands/, skills/ y agents/ existe en la CLI.
 *  4. Los alias `/forge why|explica|deploy|share|progress` se presentan como alias de skill y apuntan a skills reales.
 */

import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { ROOT, mdFiles } from "./helpers.js";
import { SALIDA } from "../core/engine-cli.js";

const leer = (/** @type {string} */ ruta) => readFileSync(join(ROOT, ruta), "utf8").replace(/\r\n/g, "\n");
const IMPLEMENTAR = leer("commands/sdd.implementar.md");

describe("sdd.implementar invoca el motor y decide por códigos de salida", () => {
  test("cita `fragua run` y `fragua resume` como órdenes", () => {
    assert.match(IMPLEMENTAR, /^fragua run\b/m, "falta la invocación `fragua run`");
    assert.match(IMPLEMENTAR, /^fragua resume\b/m, "falta la invocación `fragua resume`");
  });

  test("sin --motor usa el ciclo verificado; el clásico figura como retirado y no se ofrece", () => {
    for (const m of IMPLEMENTAR.matchAll(/^fragua (?:run|resume)\b.*$/gm)) {
      assert.ok(!/--motor/.test(m[0]), `la invocación por defecto no debe fijar --motor: ${m[0]}`);
    }
    assert.doesNotMatch(IMPLEMENTAR, /--motor clasico/);
    assert.match(IMPLEMENTAR, /motor clásico se retiró/i);
    assert.match(IMPLEMENTAR, /sin aislamiento/);
    assert.match(IMPLEMENTAR, /en tu equipo/);
  });

  test("la tabla de códigos coincide con SALIDA del motor", () => {
    const filas = [...IMPLEMENTAR.matchAll(/^\| `(\d+)` \|/gm)].map((m) => Number(m[1])).sort();
    assert.deepEqual(filas, Object.values(SALIDA).sort(), "la tabla del comando debe tener exactamente los códigos de SALIDA");
    assert.match(IMPLEMENTAR, /cualquier otro código[^\n]*fallo/i);
  });

  test("no decide leyendo el texto de la salida de fragua", () => {
    for (const l of IMPLEMENTAR.split("\n")) {
      if (/^\s*fragua (run|resume)\b/.test(l)) {
        assert.ok(!/\|\s*(grep|sed|awk|tee)\b|\$\(/.test(l), `la orden no se filtra ni se captura: ${l}`);
      }
    }
    assert.ok(!/\bTask\(/.test(IMPLEMENTAR), "no implementa por prompt con agentes");
  });

  test("camino honesto cuando el anfitrión no puede ejecutar la orden: menor garantía, sin afirmar «verificado»", () => {
    assert.match(IMPLEMENTAR, /no puede ejecutar/i);
    assert.match(IMPLEMENTAR, /menor garantía/i);
  });

  // La rama que toma el comando, con la orden sustituida por un doble que sale con cada código
  const bloque = /```bash\n(case "\$CODIGO" in[\s\S]*?\nesac)\n```/.exec(IMPLEMENTAR);
  test("existe el bloque `case \"$CODIGO\"`", () => assert.ok(bloque, "falta el bloque case"));
  const hayBash = spawnSync("bash", ["-c", "exit 0"]).status === 0;
  const ramas = /** @type {[string, string][]} */ ([
    ["0", "ok"], ["1", "fallo"], ["3", "revision"], ["4", "sin_aislamiento"],
    ["2", "fallo"], ["127", "fallo"], ["130", "fallo"], ["", "fallo"],
  ]);
  for (const [codigo, rama] of ramas) {
    test(`código «${codigo}» toma la rama ${rama}`, { skip: !hayBash || !bloque }, () => {
      const r = spawnSync("bash", ["-c", `CODIGO="$1"\n${bloque?.[1]}\necho "RAMA=$RAMA"`, "x", codigo], { encoding: "utf8" });
      assert.equal(r.status, 0, r.stderr);
      assert.match(r.stdout, new RegExp(`RAMA=${rama}$`, "m"));
    });
  }
});

describe("rutas `core/` citadas en commands/ existen", () => {
  for (const f of mdFiles("commands")) {
    const nombre = f.split(/[\/]/).pop() ?? f;
    test(nombre, () => {
      const txt = readFileSync(f, "utf8");
      const faltan = new Set();
      for (const m of txt.matchAll(/(?<![\w./-])core\/[A-Za-z0-9_./-]+\.[A-Za-z0-9]+/g)) {
        if (!existsSync(join(ROOT, m[0]))) faltan.add(m[0]);
      }
      assert.deepEqual([...faltan], [], `${nombre} cita archivos inexistentes`);
    });
  }
});

describe("órdenes `fragua <x>` / `forge <x>` citadas existen en la CLI", () => {
  const cli = leer("cli/index.js");
  const casos = new Set([...cli.matchAll(/case "([^"]+)"/g)].map((m) => m[1]));
  /** @param {string} dir */
  const archivos = (dir) => readdirSync(join(ROOT, dir), { recursive: true, withFileTypes: true })
    .filter((e) => e.isFile() && e.name.endsWith(".md"))
    .map((e) => join(e.parentPath ?? e.path, e.name));
  const ORDEN = /(?<![\w/.-])(?:fragua|forge) ([a-z][a-z-]*)(?![\w.-])/g;
  for (const dir of ["commands", "skills", "agents"]) {
    test(dir, () => {
      const mal = new Set();
      for (const f of archivos(dir)) {
        const txt = readFileSync(f, "utf8").replace(/\r\n/g, "\n");
        const tramos = [
          ...[...txt.matchAll(/```[^\n]*\n([\s\S]*?)```/g)].flatMap((m) => m[1].split("\n").map((l) => l.replace(/^\s*(?:\$|#)?\s*/, "")).filter((l) => /^(fragua|forge) /.test(l))),
          ...[...txt.matchAll(/`((?:fragua|forge) [^`\n]+)`/g)].map((m) => m[1]),
        ];
        for (const t of tramos) for (const m of t.matchAll(ORDEN)) if (!casos.has(m[1])) mal.add(`${f.slice(ROOT.length + 1)}: ${m[0]}`);
      }
      assert.deepEqual([...mal], []);
    });
  }
});

describe("alias de skill de /forge", () => {
  const forge = leer("commands/forge.md");
  test("forge.md no presenta why/explica/deploy/share/progress como órdenes de la CLI", () => {
    assert.ok(!/(?<![/\w])(?:fragua|forge) (?:why|explica|deploy|share|progress)\b/.test(forge), "orden de terminal inexistente");
    assert.match(forge, /alias de skill/i);
    assert.match(forge, /no (?:son|existen como) órdenes? de (?:la )?(?:CLI|terminal)/i);
  });
  test("cada alias apunta a una skill existente", () => {
    const skills = [...forge.matchAll(/skills\/([a-z-]+)\/SKILL\.md/g)].map((m) => m[1]);
    assert.ok(skills.length >= 3);
    for (const s of skills) assert.ok(existsSync(join(ROOT, "skills", s, "SKILL.md")), s);
  });
});
