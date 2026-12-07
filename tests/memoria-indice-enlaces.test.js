// @ts-check
/**
 * Verificación de cierre 2026-12-05, V2-4: `podarIndice` y el hook de memoria no escriben `.sdd/memoria/indice.jsonl` a través de una
 * unión o un enlace en `.sdd`, en `.sdd/memoria` o en el propio archivo, ni sobre un archivo con más de un enlace. Se saltan con un
 * motivo, sin lanzar. En Windows se usa una unión de directorio (no pide permisos); un enlace simbólico de archivo da EPERM sin
 * privilegios: ese caso se prueba solo si el sistema lo deja y, si no, queda declarado como no comprobado.
 */
import "./helpers-sin-residuos.js";
import { test, describe, before, after } from "node:test";
import assert from "node:assert/strict";
import { appendFileSync, linkSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { noVerificado } from "./helpers-enlaces.js";
import { podarIndice } from "../guardian/shared/memoria-consulta.js";

const HOOK = fileURLToPath(new URL("../guardian/agent-memory.js", import.meta.url));
const viejo = (n) => JSON.stringify({ ts: Date.now() - 200 * 86_400_000, fecha: "2020-01-01", agente: "tester", archivo: "src/a.js", n, resumen: "caducada", bytes: 1 });
const reciente = (n) => JSON.stringify({ ts: Date.now(), fecha: new Date().toISOString().slice(0, 10), agente: "tester", archivo: "src/a.js", n, resumen: "vigente", bytes: 1 });
/** Índice con dos caducadas y una vigente: `podarIndice` lo reescribiría */
const CONTENIDO = [viejo(1), viejo(2), reciente(1)].join("\n") + "\n";

/** @type {string} */ let base;
/** @type {string[]} */ const uniones = [];
before(() => { base = realpathSync(mkdtempSync(join(tmpdir(), "fragua-idx-"))); });
after(() => {
  // Primero las uniones, para que el borrado no entre por ellas en la carpeta de fuera
  for (const u of uniones) { try { unlinkSync(u); } catch { try { rmSync(u, { recursive: false, force: true }); } catch { /* ya no está */ } } }
  rmSync(base, { recursive: true, force: true });
});

let n = 0;
/** Proyecto y carpeta «de fuera» con su memoria. @returns {{ p: string, fuera: string, victima: string }} */
function escenario() {
  const dir = join(base, `e${n++}`);
  const p = join(dir, "proyecto"); const fuera = join(dir, "fuera");
  mkdirSync(p, { recursive: true }); mkdirSync(join(fuera, "memoria"), { recursive: true });
  const victima = join(fuera, "memoria", "indice.jsonl");
  writeFileSync(victima, CONTENIDO);
  return { p, fuera, victima };
}
/** @param {string} destino @param {string} enlace */
function union(destino, enlace) { symlinkSync(destino, enlace, "junction"); uniones.push(enlace); }

describe("podarIndice no sigue enlaces", () => {
  test("con `.sdd` como unión hacia fuera: no reescribe lo de fuera", () => {
    const { p, fuera, victima } = escenario();
    union(fuera, join(p, ".sdd"));
    const r = podarIndice(p);
    assert.equal(r.podada, false);
    assert.equal(readFileSync(victima, "utf8"), CONTENIDO);
  });

  test("con `.sdd/memoria` como unión hacia fuera: no reescribe lo de fuera", () => {
    const { p, fuera, victima } = escenario();
    mkdirSync(join(p, ".sdd"));
    union(join(fuera, "memoria"), join(p, ".sdd", "memoria"));
    const r = podarIndice(p);
    assert.equal(r.podada, false);
    assert.equal(readFileSync(victima, "utf8"), CONTENIDO);
  });

  test("con el índice como enlace duro a un archivo de fuera: se salta y la víctima no cambia", () => {
    const { p, fuera, victima } = escenario();
    mkdirSync(join(p, ".sdd", "memoria"), { recursive: true });
    const aparte = join(fuera, "otro.txt");
    writeFileSync(aparte, CONTENIDO);
    linkSync(aparte, join(p, ".sdd", "memoria", "indice.jsonl"));
    const r = podarIndice(p);
    assert.equal(r.podada, false);
    assert.equal(readFileSync(aparte, "utf8"), CONTENIDO);
    assert.equal(lstatSync(join(p, ".sdd", "memoria", "indice.jsonl")).nlink > 1, true, "el enlace sigue como estaba");
  });

  test("con el índice como enlace simbólico de archivo (si el sistema lo permite): se salta", (t) => {
    const { p, victima } = escenario();
    mkdirSync(join(p, ".sdd", "memoria"), { recursive: true });
    try { symlinkSync(victima, join(p, ".sdd", "memoria", "indice.jsonl"), "file"); } catch (e) {
      return noVerificado(t, `no se puede crear un enlace simbólico de archivo en este equipo (${/** @type {any} */ (e).code}), así que no se comprobó el rechazo`);
    }
    const r = podarIndice(p);
    assert.equal(r.podada, false);
    assert.equal(readFileSync(victima, "utf8"), CONTENIDO);
  });

  test("lo normal sigue podándose", () => {
    const { p } = escenario();
    mkdirSync(join(p, ".sdd", "memoria"), { recursive: true });
    const idx = join(p, ".sdd", "memoria", "indice.jsonl");
    writeFileSync(idx, CONTENIDO);
    const r = podarIndice(p);
    assert.equal(r.podada, true);
    assert.match(readFileSync(idx, "utf8"), /vigente/);
    assert.doesNotMatch(readFileSync(idx, "utf8"), /caducada/);
  });
});

describe("el hook de memoria no añade al índice a través de enlaces", () => {
  /** Lanza el hook de memoria con una escritura de `src/a.js` en `p` */
  function hook(/** @type {string} */ p) {
    const ev = { tool_name: "Write", tool_input: { file_path: join(p, "src", "a.js"), content: "export const a = 1;\n" }, tool_response: { success: true } };
    const env = { ...process.env, CLAUDE_PROJECT_DIR: p, FRAGUA_AGENTE: "tester" };
    return spawnSync(process.execPath, [HOOK], { input: JSON.stringify(ev), cwd: p, env, encoding: "utf8", timeout: 20000 });
  }

  test("con `.sdd` como unión hacia fuera: no añade y no rompe el hook", () => {
    const { p, fuera, victima } = escenario();
    union(fuera, join(p, ".sdd"));
    const r = hook(p);
    assert.equal(r.status, 0, r.stderr);
    assert.equal(readFileSync(victima, "utf8"), CONTENIDO);
    assert.match(r.stderr, /enlace|unión|índice/i, "deja constancia de por qué se salta");
  });

  test("con `.sdd/memoria` como unión hacia fuera: no añade y no rompe el hook", () => {
    const { p, fuera, victima } = escenario();
    mkdirSync(join(p, ".sdd"));
    union(join(fuera, "memoria"), join(p, ".sdd", "memoria"));
    const r = hook(p);
    assert.equal(r.status, 0, r.stderr);
    assert.equal(readFileSync(victima, "utf8"), CONTENIDO);
  });

  test("con el índice como enlace duro a un archivo de fuera: no añade", () => {
    const { p, fuera } = escenario();
    mkdirSync(join(p, ".sdd", "memoria"), { recursive: true });
    const aparte = join(fuera, "otro.txt");
    writeFileSync(aparte, CONTENIDO);
    linkSync(aparte, join(p, ".sdd", "memoria", "indice.jsonl"));
    const r = hook(p);
    assert.equal(r.status, 0, r.stderr);
    assert.equal(readFileSync(aparte, "utf8"), CONTENIDO);
  });

  test("lo normal sigue añadiendo", () => {
    const { p } = escenario();
    const r = hook(p);
    assert.equal(r.status, 0, r.stderr);
    assert.match(readFileSync(join(p, ".sdd", "memoria", "indice.jsonl"), "utf8"), /a\.js/);
  });
});
