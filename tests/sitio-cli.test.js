// @ts-check
/**
 * Spec 2026-11-29-camino-ligero-sitio-estatico, RF-003 (CA-003-05), RF-004 (CA-004-04), RF-006 (CA-006-02) y RF-007.
 * La orden `comprobar-sitio`: salidas, ayuda, marcado solo con terminal real, y sin publicar ni borrar.
 */
import { test, describe, afterEach } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, readFileSync, existsSync, readdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { cmdComprobarSitio, USO } from "../cli/comandos/comprobar-sitio.js";
import { CASILLAS_POR_DEFECTO } from "../core/sitio/manuales.js";
import { PERFILES } from "../core/enrutador/perfiles.js";

const CLI = resolve(dirname(fileURLToPath(import.meta.url)), "..", "cli", "index.js");
const BUENA = '<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Hola</title></head><body><p>hola</p></body></html>\n';
const AHORA = () => new Date("2026-11-29T15:00:00.000Z");
/** @type {string[]} */ const creadas = [];
afterEach(() => { for (const d of creadas.splice(0)) rmSync(d, { recursive: true, force: true }); });
function proyecto(html = BUENA) {
  const d = mkdtempSync(join(tmpdir(), "fragua-cli-"));
  creadas.push(d);
  writeFileSync(join(d, "index.html"), html);
  return d;
}
/** @param {string[]} argv @param {{cwd:string, terminal?:boolean}} o */
async function correr(argv, o) {
  /** @type {string[]} */ const sal = [];
  const codigo = await cmdComprobarSitio(argv, { cwd: o.cwd, esTerminal: () => o.terminal === true, env: {}, confirmar: async () => true, ahora: AHORA, escribir: (t) => sal.push(t) });
  return { codigo, texto: sal.join("\n") };
}

describe("orden comprobar-sitio (RF-003, RF-007)", () => {
  test("CA-003-05: un sitio correcto sale con 0 y dice que la revisión humana está pendiente", async () => {
    const r = await correr([], { cwd: proyecto() });
    assert.equal(r.codigo, 0);
    assert.match(r.texto, /pendiente/i);
    assert.match(r.texto, /sin aprobaci[oó]n verificable/i);
  });

  test("CA-003-05: un sitio con errores sale con 1", async () => {
    const r = await correr([], { cwd: proyecto(BUENA.replace("<p>", '<a href="roto.html">x</a><p>')) });
    assert.equal(r.codigo, 1);
    assert.match(r.texto, /roto\.html|enlace/i);
  });

  test("CA-003-05: --exigir-revision hace que una casilla pendiente también salga con 1", async () => {
    const d = proyecto();
    assert.equal((await correr([], { cwd: d })).codigo, 0);
    assert.equal((await correr(["--exigir-revision"], { cwd: d })).codigo, 1);
  });

  test("--json da un objeto con nivel, veredicto y aprobación", async () => {
    const r = await correr(["--json"], { cwd: proyecto() });
    const o = JSON.parse(r.texto);
    assert.equal(o.nivel, "manual-local");
    assert.equal(o.veredicto, "pasa");
    assert.match(o.aprobacion, /sin aprobaci[oó]n verificable/i);
  });

  test("--registrar guarda el informe y lo dice; sin la opción no se escribe nada en el proyecto", async () => {
    const d = proyecto();
    await correr([], { cwd: d });
    assert.equal(existsSync(join(d, ".sdd")), false);
    const r = await correr(["--registrar"], { cwd: d });
    assert.equal(r.codigo, 0);
    assert.equal(readdirSync(join(d, ".sdd", "sitio", "informes")).length, 1);
  });

  test("CA-007-02: argumento desconocido, opción sin valor y carpeta inexistente salen con 2 y un mensaje claro", async () => {
    const d = proyecto();
    for (const argv of [["--no-existe"], ["--marcar"], ["no-hay-tal-carpeta"], ["--cwd"]]) {
      const r = await correr(argv, { cwd: d });
      assert.equal(r.codigo, 2, argv.join(" "));
      assert.doesNotMatch(r.texto, /\bat .*\.js:\d+/, "no debe salir una traza");
      assert.ok(r.texto.length > 10);
    }
  });

  test("CA-005-01: una carpeta que sale del proyecto sale con 2", async () => {
    assert.equal((await correr([".."], { cwd: proyecto() })).codigo, 2);
  });

  test("CA-007-01: --help y -h muestran la ayuda y no crean ni comprueban nada", async () => {
    const d = proyecto();
    for (const h of ["--help", "-h"]) {
      const r = await correr([h], { cwd: d });
      assert.equal(r.codigo, 0);
      assert.match(r.texto, /comprobar-sitio/);
    }
    assert.equal(existsSync(join(d, ".sdd")), false);
    assert.match(USO, /comprobar-sitio/);
  });
});

describe("pruebas manuales por la orden (RF-004)", () => {
  test("--pruebas-manuales crea la lista por defecto y la deja sin respuestas", async () => {
    const d = proyecto();
    const r = await correr(["--pruebas-manuales"], { cwd: d });
    assert.equal(r.codigo, 0);
    const g = JSON.parse(readFileSync(join(d, ".sdd", "sitio", "pruebas-manuales.json"), "utf8"));
    assert.equal(g.casillas.length, CASILLAS_POR_DEFECTO.length);
  });

  test("CA-004-04: marcar una casilla sin terminal real se rechaza y no escribe nada", async () => {
    const d = proyecto();
    await correr(["--pruebas-manuales"], { cwd: d });
    const antes = readFileSync(join(d, ".sdd", "sitio", "pruebas-manuales.json"), "utf8");
    const r = await correr(["--marcar", CASILLAS_POR_DEFECTO[0].id, "--si", "--quien", "Ana"], { cwd: d, terminal: false });
    assert.equal(r.codigo, 1);
    assert.match(r.texto, /terminal/i);
    assert.equal(readFileSync(join(d, ".sdd", "sitio", "pruebas-manuales.json"), "utf8"), antes);
  });

  // CA-001-12: cada caso falla solo por lo suyo (en los demás, terminal, fuera de CI y código correcto)
  for (const [caso, ctx, dice] of /** @type {[string, any, RegExp][]} */ ([
    ["sin terminal", { esTerminal: () => false, env: {}, confirmar: async () => true }, /terminal real/],
    ["en integración continua", { esTerminal: () => true, env: { CI: "true" }, confirmar: async () => true }, /integración continua/],
    ["con el código equivocado", { esTerminal: () => true, env: {}, confirmar: async () => false }, /código no coincide/],
    ["sin forma de pedir el código", { esTerminal: () => true, env: {} }, /no se puede pedir la confirmación/],
  ])) {
    test(`CA-001-12: ${caso}, --marcar no guarda nada, lo dice y sale con 1`, async () => {
      const d = proyecto();
      await correr(["--pruebas-manuales"], { cwd: d });
      const antes = readFileSync(join(d, ".sdd", "sitio", "pruebas-manuales.json"), "utf8");
      /** @type {string[]} */ const sal = [];
      const codigo = await cmdComprobarSitio(["--marcar", CASILLAS_POR_DEFECTO[0].id, "--si", "--quien", "Ana"], { cwd: d, ...ctx, escribir: (t) => sal.push(t) });
      assert.equal(codigo, 1, sal.join("\n"));
      assert.match(sal.join("\n"), dice);
      assert.match(sal.join("\n"), /no se guardó nada/i);
      assert.equal(readFileSync(join(d, ".sdd", "sitio", "pruebas-manuales.json"), "utf8"), antes);
    });
  }

  test("CA-001-12: si el sitio cambia mientras se teclea el código, no se marca", async () => {
    const d = proyecto();
    /** @type {string[]} */ const sal = [];
    const codigo = await cmdComprobarSitio(["--marcar", CASILLAS_POR_DEFECTO[0].id, "--si", "--quien", "Ana"], {
      cwd: d, esTerminal: () => true, env: {}, escribir: (t) => sal.push(t),
      confirmar: async () => { writeFileSync(join(d, "index.html"), BUENA.replace("<p>", "<p>otra cosa ")); return true; },
    });
    assert.equal(codigo, 1, sal.join("\n"));
    assert.equal(existsSync(join(d, ".sdd", "sitio", "pruebas-manuales.json")), false);
  });

  test("CA-001-12: la orden real pide el código tecleado (cli/index.js lo entrega)", () => {
    const d = proyecto();
    const conTerminal = "data:text/javascript,process.stdin.isTTY=true;process.stdout.isTTY=true;";
    const env = { ...process.env, FORCE_COLOR: "0", NO_COLOR: "1" };
    delete env.CI;
    // Quien lanza las pruebas puede ser un agente, y un agente no marca (spec 2026-12-29-hablar-claro-y-casillas, CA-003-04)
    for (const k of [...Object.values(PERFILES).flatMap((p) => p.senalesDeEntorno), "CLAUDE_AGENT_NAME", "FRAGUA_AGENTE", "FORGE_AGENTE"]) delete env[k];
    const r = spawnSync(process.execPath, ["--import", conTerminal, CLI, "comprobar-sitio", "--marcar", CASILLAS_POR_DEFECTO[0].id, "--si", "--quien", "Ana"],
      { cwd: d, encoding: "utf8", timeout: 120_000, env, input: "MAL\n" });
    assert.match(r.stdout, /teclea el código/i, r.stdout + r.stderr);
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.equal(existsSync(join(d, ".sdd", "sitio", "pruebas-manuales.json")), false);
  });

  test("con terminal real, --marcar guarda la respuesta atada a la huella actual, y el informe la muestra confirmada sin firma", async () => {
    const d = proyecto();
    await correr(["--pruebas-manuales"], { cwd: d });
    const m = await correr(["--marcar", CASILLAS_POR_DEFECTO[0].id, "--si", "--quien", "Ana"], { cwd: d, terminal: true });
    assert.equal(m.codigo, 0);
    const r = await correr(["--json"], { cwd: d });
    const o = JSON.parse(r.texto);
    assert.equal(o.revisionHumana.confirmadas, 1);
    const c = await correr([], { cwd: d });
    assert.match(c.texto, /confirmad[oa] por la persona \(sin firma\)/i);
    assert.doesNotMatch(c.texto, /verificad[oa]/i);
  });

  test("--marcar exige --quien y exactamente una de --si o --no", async () => {
    const d = proyecto();
    await correr(["--pruebas-manuales"], { cwd: d });
    const id = CASILLAS_POR_DEFECTO[0].id;
    assert.equal((await correr(["--marcar", id, "--si"], { cwd: d, terminal: true })).codigo, 2);
    assert.equal((await correr(["--marcar", id, "--quien", "Ana"], { cwd: d, terminal: true })).codigo, 2);
    assert.equal((await correr(["--marcar", id, "--si", "--no", "--quien", "Ana"], { cwd: d, terminal: true })).codigo, 2);
  });
});

describe("copia y acciones irreversibles (RF-006)", () => {
  test("--copia crea una copia en .sdd/sitio/copias y no toca el sitio", async () => {
    const d = proyecto();
    const r = await correr(["--copia"], { cwd: d });
    assert.equal(r.codigo, 0);
    assert.equal(readdirSync(join(d, ".sdd", "sitio", "copias")).length, 1);
    assert.equal(readFileSync(join(d, "index.html"), "utf8"), BUENA);
  });

  test("CA-006-02: la orden no tiene ninguna opción de publicar ni de borrar", async () => {
    const d = proyecto();
    for (const op of ["--publicar", "--borrar", "--desplegar", "--eliminar"]) {
      assert.equal((await correr([op], { cwd: d })).codigo, 2, op);
    }
    assert.equal(existsSync(join(d, "index.html")), true);
  });
});

describe("integración con la línea de órdenes (RF-007)", () => {
  test("CA-007-01: fragua comprobar-sitio --help muestra su ayuda, sale con 0 y no crea nada", () => {
    const d = proyecto();
    const r = spawnSync(process.execPath, [CLI, "comprobar-sitio", "--help"], { cwd: d, encoding: "utf8", timeout: 60_000 });
    assert.equal(r.status, 0, r.stderr);
    assert.match(r.stdout, /comprobar-sitio/);
    assert.equal(existsSync(join(d, ".sdd")), false);
    assert.equal(existsSync(join(d, ".claude")), false);
  });

  test("la ayuda general lista la orden", () => {
    const r = spawnSync(process.execPath, [CLI, "--help"], { encoding: "utf8", timeout: 60_000 });
    assert.match(r.stdout, /comprobar-sitio/);
  });

  test("fragua comprobar-sitio sobre un sitio correcto sale con 0 y sin modelo ni red", () => {
    const d = proyecto();
    const env = { ...process.env }; delete env.ANTHROPIC_API_KEY;
    const r = spawnSync(process.execPath, [CLI, "comprobar-sitio"], { cwd: d, encoding: "utf8", timeout: 60_000, env });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.match(r.stdout, /manual-local/);
  });
});
