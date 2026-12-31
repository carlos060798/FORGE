// @ts-check
/**
 * Verificación de cierre 2026-12-05, V2-5 y V2-6 (cosméticos de `fragua desinstalar`):
 *  - un `opencode.json` ajeno escrito en una línea no se reformatea: el formato compacto se conserva y, si no hay nada de Fragua que
 *    quitar, no se escribe;
 *  - el aviso de una unión o un enlace se da UNA vez, no una por archivo que cuelga de ella.
 */
import "./helpers-sin-residuos.js";
import { test, describe, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, unlinkSync, writeFileSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const CLI = join(dirname(fileURLToPath(import.meta.url)), "..", "cli", "index.js");

/** @type {string} */ let base;
/** @type {string[]} */ const uniones = [];
before(() => { base = realpathSync(mkdtempSync(join(tmpdir(), "fragua-dfa-"))); });
after(() => {
  for (const u of uniones) { try { unlinkSync(u); } catch { try { rmSync(u, { recursive: false, force: true }); } catch { /* ya no está */ } } }
  rmSync(base, { recursive: true, force: true });
});

let n = 0;
function proyecto() {
  const p = join(base, `p${n++}`);
  mkdirSync(p, { recursive: true });
  spawnSync("git", ["init", "-q"], { cwd: p });
  return p;
}
/** @param {string} cwd @param {string[]} args */
function fragua(cwd, args) {
  const casa = join(base, "casa");
  mkdirSync(casa, { recursive: true });
  // E1-12: confirmar el borrado exige una persona en un terminal; aquí se inyecta
  const orden = args[0] === "desinstalar" && args[1] === "--confirmar"
    ? [join(dirname(CLI), "..", "tests", "ayudas", "desinstalar-con-persona.mjs"), join(dirname(CLI), "comandos", "desinstalar.js")]
    : [CLI, ...args];
  const r = spawnSync(process.execPath, orden, { cwd, encoding: "utf8", timeout: 240_000, env: { ...process.env, HOME: casa, USERPROFILE: casa, FRAGUA_HOME: join(casa, "estado") } });
  return { status: r.status, salida: (r.stdout ?? "") + (r.stderr ?? "") };
}

describe("V2-5: el formato de un JSON ajeno", () => {
  test("opencode.json en una línea: tras instalar y desinstalar queda con el mismo contenido y en una línea", () => {
    const p = proyecto();
    const suyo = '{"plugin":["mio"],"theme":"oscuro"}';
    writeFileSync(join(p, "opencode.json"), suyo);
    assert.equal(fragua(p, ["init", "--integracion", "opencode"]).status, 0);
    assert.equal(readFileSync(join(p, "opencode.json"), "utf8").includes("\n"), false, "init reformateó un archivo de una línea");
    const r = fragua(p, ["desinstalar", "--confirmar"]);
    assert.equal(r.status, 0, r.salida);
    assert.equal(readFileSync(join(p, "opencode.json"), "utf8"), suyo);
  });

  test("opencode.json con sangría: se conserva la sangría de la persona", () => {
    const p = proyecto();
    const suyo = JSON.stringify({ plugin: ["mio"] }, null, 4) + "\n";
    writeFileSync(join(p, "opencode.json"), suyo);
    assert.equal(fragua(p, ["init", "--integracion", "opencode"]).status, 0);
    assert.equal(fragua(p, ["desinstalar", "--confirmar"]).status, 0);
    assert.equal(readFileSync(join(p, "opencode.json"), "utf8"), suyo);
  });
});

describe("V2-6: una unión se avisa una sola vez", () => {
  test("`.claude/commands` como unión hacia fuera: un solo aviso y lo de fuera intacto", () => {
    const p = proyecto();
    assert.equal(fragua(p, ["init", "--integracion", "claude"]).status, 0);
    const fuera = join(base, `fuera${n++}`);
    mkdirSync(fuera, { recursive: true });
    const comandos = join(p, ".claude", "commands");
    const nombres = readdirSync(comandos);
    for (const f of nombres) writeFileSync(join(fuera, f), readFileSync(join(comandos, f)));
    rmSync(comandos, { recursive: true, force: true });
    symlinkSync(fuera, comandos, "junction");
    uniones.push(comandos);
    const r = fragua(p, ["desinstalar", "--confirmar"]);
    assert.equal(r.status, 0, r.salida);
    const avisos = r.salida.split("\n").filter((l) => /\.claude[\\/]commands.*enlace o una unión/.test(l));
    assert.equal(avisos.length, 1, avisos.join("\n"));
    assert.deepEqual(readdirSync(fuera).sort(), nombres.sort(), "se tocó lo de fuera");
  });
});
