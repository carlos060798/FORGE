// @ts-check
/**
 * Spec 2026-12-04-modos-en-init-y-diagnostico (brecha C-02): `init --modo/--persona`, alias, graduación en `doctor` y el
 * texto de modo sin soporte. Ejecuta la CLI de verdad con un perfil de usuario temporal.
 */
import { test, describe, after } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { leerModoDeYaml } from "../core/modos/lector.js";
import { graduacion } from "../core/modos/graduacion.js";
import { escribirModoEnYaml } from "../core/modos/escritura.js";
import { CLI } from "./instalacion-ayudas.js";

/** Carpetas temporales de este archivo: se borran al terminar. */
const creadas = [];
after(() => { for (const d of creadas) rmSync(d, { recursive: true, force: true, maxRetries: 3 }); });
const temporal = (p) => { const d = realpathSync(mkdtempSync(join(tmpdir(), p))); creadas.push(d); return d; };

function usuario() {
  const home = temporal("fragua-modos-h-");
  const env = { ...process.env, HOME: home, USERPROFILE: home, LOCALAPPDATA: home, FRAGUA_HOME: home, FRAGUA_LLM_PROVIDER: "stub", ANTHROPIC_API_KEY: "", CLAUDE_API_KEY: "" };
  delete env.FORGE_HOME; delete env.FORGE_LLM_PROVIDER;
  return { home, env };
}
function ejecutar(cwd, args, u = usuario()) {
  const r = spawnSync(process.execPath, [CLI, ...args], { cwd, env: u.env, encoding: "utf8", input: "", timeout: 150_000 });
  return { status: r.status, salida: (r.stdout ?? "") + (r.stderr ?? "") };
}
const config = (cwd) => readFileSync(join(cwd, ".sdd", "sdd.config.yaml"), "utf8");
function conConfig(texto, extra = {}) {
  const cwd = temporal("fragua-modos-");
  mkdirSync(join(cwd, ".sdd"));
  writeFileSync(join(cwd, ".sdd", "sdd.config.yaml"), texto);
  for (const [n, c] of Object.entries(extra)) writeFileSync(join(cwd, n), c);
  return cwd;
}
const commandos = (cwd) => readdirSync(join(cwd, ".claude", "commands")).length;

describe("init --modo y --persona (CA-001)", () => {
  test("CA-001-01: --modo escribe el modo en el proyecto y --persona va al estado del usuario", () => {
    const cwd = temporal("fragua-modos-"), u = usuario();
    const r = ejecutar(cwd, ["init", "--modo", "mvp", "--persona", "individual"], u);
    assert.equal(r.status, 0, r.salida);
    assert.equal(leerModoDeYaml(config(cwd)).riesgo, "mvp");
    assert.equal(JSON.parse(readFileSync(join(u.home, "persona.json"), "utf8")).persona, "individual");
    assert.doesNotMatch(config(cwd), /^\s*persona\s*:/m);
    assert.equal(commandos(cwd), 7); // camino principal + /sdd.diseñar (ruta guiada)
  });

  test("CA-001-05: la persona «experto» instala todas las órdenes", () => {
    const cwd = temporal("fragua-modos-");
    const r = ejecutar(cwd, ["init", "--persona=experto"]);
    assert.equal(r.status, 0, r.salida);
    assert.ok(commandos(cwd) > 30);
    assert.match(config(cwd), /perfil: "completo"/);
  });

  for (const [nombre, args, patron] of /** @type {[string, string[], RegExp][]} */ ([
    // E1-11: el boceto («prototipo») no se ofrece al instalar, así que no se anuncia como valor válido
    ["un modo que no existe", ["--modo", "gigante"], /Valores: personal.*mvp/],
    ["--modo sin valor", ["--modo"], /Valores: personal.*mvp/],
    ["el boceto, que aún no se ofrece", ["--modo", "prototipo"], /Qué hacer/],
    ["una persona que no existe", ["--persona", "jefe"], /guiado.*individual.*experto/],
    ["--modo junto con --guided", ["--modo", "mvp", "--guided"], /Qué hacer/],
    ["--modo con --global", ["--modo", "mvp", "--global"], /Qué hacer/],
  ])) {
    test(`CA-001-02: ${nombre}: error sin escribir nada`, () => {
      const cwd = temporal("fragua-modos-");
      const r = ejecutar(cwd, ["init", ...args]);
      assert.notEqual(r.status, 0, r.salida);
      assert.match(r.salida, patron);
      assert.deepEqual(readdirSync(cwd), []);
    });
  }

  test("CA-001-03: --modo no baja el modo declarado (salida 9) ni va por debajo de las señales del proyecto (salida 8)", () => {
    const alto = conConfig("modo:\n  riesgo: producto\n");
    const r = ejecutar(alto, ["init", "--modo", "personal"]);
    assert.equal(r.status, 9, r.salida);
    assert.match(r.salida, /fragua aprobar modo personal/);
    assert.equal(config(alto), "modo:\n  riesgo: producto\n");
    assert.deepEqual(readdirSync(alto), [".sdd"]);

    const conPagos = temporal("fragua-modos-");
    writeFileSync(join(conPagos, "package.json"), JSON.stringify({ dependencies: { stripe: "1.0.0" } }));
    const s = ejecutar(conPagos, ["init", "--modo", "personal"]);
    assert.equal(s.status, 8, s.salida);
    assert.match(s.salida, /stripe/);
    assert.deepEqual(readdirSync(conPagos), ["package.json"]);
  });

  test("CA-001-04: --preset y --perfil siguen funcionando y dicen el nombre nuevo", () => {
    const cwd = temporal("fragua-modos-"), u = usuario();
    const r = ejecutar(cwd, ["init", "--preset", "startup", "--perfil", "completo"], u);
    assert.equal(r.status, 0, r.salida);
    assert.equal(leerModoDeYaml(config(cwd)).riesgo, "mvp");
    assert.ok(commandos(cwd) > 30);
    assert.match(r.salida, /--preset startup[^\n]*--modo mvp/);
    assert.match(r.salida, /--perfil completo[^\n]*--ruta tecnico/);
    assert.ok(!existsSync(join(u.home, "persona.json")), "el alias no escribe en el estado del usuario");
  });

  test("CA-001-06: update no cambia el modo ni la persona", () => {
    const cwd = temporal("fragua-modos-"), u = usuario();
    assert.equal(ejecutar(cwd, ["init"], u).status, 0);
    const r = ejecutar(cwd, ["update", "--modo", "mvp"], u);
    assert.notEqual(r.status, 0, r.salida);
    assert.match(r.salida, /fragua init --modo mvp/);
  });

  test("CA-002-01: init dice que producto no tiene soporte completo", () => {
    const cwd = temporal("fragua-modos-");
    const r = ejecutar(cwd, ["init", "--modo", "producto"]);
    assert.equal(r.status, 0, r.salida);
    assert.match(r.salida, /modo no soportado: puertas parciales/);
  });

  test("CA-002-03: del boceto a personal aparece «el boceto se queda» y nada queda aprobado", () => {
    const cwd = conConfig("modo:\n  riesgo: prototipo\n");
    const r = ejecutar(cwd, ["init", "--modo", "personal"]);
    assert.equal(r.status, 0, r.salida);
    assert.match(r.salida, /el boceto se queda/i);
    assert.equal(leerModoDeYaml(config(cwd)).riesgo, "personal");
    const estado = join(cwd, ".sdd", "estado.json");
    assert.ok(!existsSync(estado) || !/"spec_aprobado"\s*:\s*true/.test(readFileSync(estado, "utf8")));
    assert.ok(!existsSync(join(cwd, ".sdd", "aprobaciones.jsonl")));
  });
});

describe("escribir el modo en la configuración", () => {
  test("edita en su sitio, une los datos y conserva comentarios, otras claves y el fin de línea", () => {
    const antes = "# mío\r\nmodo:\r\n  riesgo: personal   # nota\r\n  datos: [borrado]\r\n\r\nsesion:\r\n  modo: \"normal\"\r\n";
    const despues = escribirModoEnYaml(antes, { riesgo: "mvp", datos: ["pagos"] });
    assert.equal(despues, "# mío\r\nmodo:\r\n  riesgo: mvp   # nota\r\n  datos: [pagos, borrado]\r\n\r\nsesion:\r\n  modo: \"normal\"\r\n");
  });
});

describe("graduación (CA-002-02)", () => {
  test("de personal a mvp: cada puerta dice si existe o falta, y la declarada cuenta", () => {
    const g = graduacion({ riesgo: "personal", puertas: [] });
    assert.equal(g.siguiente, "mvp");
    assert.ok(g.puertas.every((p) => p.estado === "existe" || p.estado === "falta"));
    const de = (x) => x.puertas.find((p) => /puertas\.seguridad/.test(p.nombre))?.estado;
    assert.equal(de(g), "falta");
    assert.equal(de(graduacion({ riesgo: "personal", puertas: ["seguridad"] })), "existe");
    assert.ok(g.puertas.some((p) => p.estado === "falta" && /revisión independiente/.test(p.nombre)));
  });

  test("más arriba de mvp dice que Fragua no lo cubre, y la plataforma no tiene siguiente", () => {
    assert.match(String(graduacion({ riesgo: "mvp", puertas: [] }).nota), /no cubre/);
    assert.equal(graduacion({ riesgo: "plataforma", puertas: [] }).siguiente, null);
    assert.ok(graduacion({ riesgo: "prototipo", puertas: [] }).checklist.some((x) => /el boceto se queda/i.test(x)));
  });

  test("doctor lista lo pendiente del modo siguiente sin contarlo como problema", () => {
    const cwd = conConfig("modo:\n  riesgo: personal\n");
    const r = ejecutar(cwd, ["doctor"]);
    assert.equal(r.status, 0, r.salida);
    assert.match(r.salida, /Modo: personal/);
    assert.match(r.salida, /Para pasar a «MVP serio» \(mvp\)/);
    assert.match(r.salida, /\[existe\]/);
    assert.match(r.salida, /\[falta\]/);
    assert.doesNotMatch(r.salida, /⚠[^\n]*\[falta\]/);
  });

  test("CA-002-01: doctor dice que producto no tiene soporte completo", () => {
    const r = ejecutar(conConfig("modo:\n  riesgo: producto\n"), ["doctor"]);
    assert.match(r.salida, /modo no soportado: puertas parciales/);
  });
});
