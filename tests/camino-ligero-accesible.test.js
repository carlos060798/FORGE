// @ts-check
/**
 * Spec 2026-11-30-camino-ligero-accesible (ADR-45, propuesta). Pruebas escritas antes que el código.
 * RF-001 declaración en el chat · RF-002 siguiente paso · RF-003 ruta de la guía · RF-004 aprobar sin estado
 * RF-005 doctor y señal de Claude · RF-006 informe en llano · RF-007 guía para personas no técnicas.
 */
import { test, describe, afterEach } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync, rmSync, readFileSync, existsSync, mkdirSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { cmdComprobarSitio, USO } from "../cli/comandos/comprobar-sitio.js";
import { CASILLAS_POR_DEFECTO } from "../core/sitio/manuales.js";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CLI = join(RAIZ, "cli", "index.js");
const BUENA = '<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Hola</title></head><body><p>hola</p></body></html>';
const AHORA = () => new Date("2026-11-30T15:00:00.000Z");
const ID = CASILLAS_POR_DEFECTO[0].id;
/** @type {string[]} */ const creadas = [];
afterEach(() => { for (const d of creadas.splice(0)) rmSync(d, { recursive: true, force: true }); });

function proyecto(html = BUENA) {
  const d = mkdtempSync(join(tmpdir(), "fragua-acc-"));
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
const guardado = (/** @type {string} */ d) => JSON.parse(readFileSync(join(d, ".sdd", "sitio", "pruebas-manuales.json"), "utf8"));
const declarar = (/** @type {string} */ d, /** @type {string[]} */ extra = []) =>
  correr(["--declarar", ID, "--si", "--quien", "Lucía", "--literal", "Sí, lo abrí en mi móvil y se ve bien", ...extra], { cwd: d, terminal: false });
/** @param {string[]} args @param {string} cwd */
const cli = (args, cwd, env = {}) => spawnSync(process.execPath, [CLI, ...args], { cwd, encoding: "utf8", timeout: 120_000, env: { ...process.env, FORCE_COLOR: "0", NO_COLOR: "1", ...env } });
function proyectoNode() {
  const d = mkdtempSync(join(tmpdir(), "fragua-acc-cli-"));
  creadas.push(d);
  writeFileSync(join(d, "package.json"), '{"name":"x","version":"1.0.0"}');
  return d;
}

describe("RF-001: declarar en el chat (sin terminal, sin firma)", () => {
  test("CA-001-01: --declarar no exige terminal, guarda y sale con 0", async () => {
    const d = proyecto();
    const r = await declarar(d);
    assert.equal(r.codigo, 0, r.texto);
    const c = guardado(d).casillas.find((/** @type {any} */ x) => x.id === ID);
    assert.equal(c.respuesta, "si");
    assert.match(c.sha256, /^[0-9a-f]{64}$/);
  });

  test("CA-001-01: sin --quien o sin --literal (o vacíos) no guarda nada y sale con 2", async () => {
    const d = proyecto();
    for (const argv of [
      ["--declarar", ID, "--si", "--literal", "sí"],
      ["--declarar", ID, "--si", "--quien", "Ana"],
      ["--declarar", ID, "--si", "--quien", "Ana", "--literal", "   "],
      ["--declarar", ID, "--quien", "Ana", "--literal", "sí"],
      ["--declarar", ID, "--si", "--no", "--quien", "Ana", "--literal", "sí"],
    ]) {
      const r = await correr(argv, { cwd: d, terminal: false });
      assert.equal(r.codigo, 2, argv.join(" "));
    }
    assert.equal(existsSync(join(d, ".sdd", "sitio", "pruebas-manuales.json")), false, "no debe crearse el archivo por un intento rechazado");
  });

  test("CA-001-02: guarda origen «chat» y la respuesta literal; --marcar guarda origen «terminal»", async () => {
    const d = proyecto();
    await declarar(d);
    const c = guardado(d).casillas.find((/** @type {any} */ x) => x.id === ID);
    assert.equal(c.origen, "chat");
    assert.equal(c.respuesta_literal, "Sí, lo abrí en mi móvil y se ve bien");
    const otra = CASILLAS_POR_DEFECTO[1].id;
    await correr(["--marcar", otra, "--si", "--quien", "Ana"], { cwd: d, terminal: true });
    assert.equal(guardado(d).casillas.find((/** @type {any} */ x) => x.id === otra).origen, "terminal");
  });

  test("CA-001-02: el literal se acota a 300 caracteres, sin caracteres de control y sin secretos", async () => {
    const d = proyecto();
    const larga = "a".repeat(500);
    await correr(["--declarar", ID, "--si", "--quien", "Ana", "--literal", larga], { cwd: d, terminal: false });
    assert.ok(guardado(d).casillas.find((/** @type {any} */ x) => x.id === ID).respuesta_literal.length <= 300);
    const d2 = proyecto();
    const secreto = "sk-ant-api03-" + "x".repeat(40);
    await correr(["--declarar", ID, "--si", "--quien", "Ana", "--literal", `mi clave es ${secreto} y sí`], { cwd: d2, terminal: false });
    assert.doesNotMatch(readFileSync(join(d2, ".sdd", "sitio", "pruebas-manuales.json"), "utf8"), /sk-ant-api03-x{20}/);
  });

  test("CA-001-03: el informe muestra la declaración en un bloque propio y nunca como confirmada, revisada ni verificada", async () => {
    const d = proyecto();
    await declarar(d);
    const t = (await correr([], { cwd: d })).texto;
    assert.match(t, /declarada por la persona en el chat/i);
    assert.match(t, /sin comprobar/i);
    assert.doesNotMatch(t.split("\n").filter((l) => /abr[ií] el sitio en un m[oó]vil/i.test(l)).join("\n"), /confirmada por la persona|verificad/i);
    const j = JSON.parse((await correr(["--json"], { cwd: d })).texto);
    const c = j.revisionHumana.casillas.find((/** @type {any} */ x) => x.id === ID);
    assert.equal(c.estado, "declarada");
    assert.equal(j.revisionHumana.confirmadas, 0);
    assert.equal(j.revisionHumana.declaradas, 1);
  });

  test("CA-001-03: declarar «no» cuenta como rechazada", async () => {
    const d = proyecto();
    await correr(["--declarar", ID, "--no", "--quien", "Ana", "--literal", "no, se corta en el móvil"], { cwd: d, terminal: false });
    const j = JSON.parse((await correr(["--json"], { cwd: d })).texto);
    assert.equal(j.revisionHumana.casillas.find((/** @type {any} */ x) => x.id === ID).estado, "rechazada");
    assert.equal(j.estadoGlobal, "revision_humana_rechazada");
  });

  test("CA-001-04: si el sitio cambia, la declaración caduca", async () => {
    const d = proyecto();
    await declarar(d);
    writeFileSync(join(d, "index.html"), BUENA.replace("hola", "adiós"));
    const j = JSON.parse((await correr(["--json"], { cwd: d })).texto);
    assert.equal(j.revisionHumana.casillas.find((/** @type {any} */ x) => x.id === ID).estado, "caducada");
  });

  test("CA-001-05: con todas las casillas declaradas el estado es declarado_en_chat, nunca listo", async () => {
    const d = proyecto();
    for (const c of CASILLAS_POR_DEFECTO) await correr(["--declarar", c.id, "--si", "--quien", "Ana", "--literal", "sí, lo revisé"], { cwd: d, terminal: false });
    const j = JSON.parse((await correr(["--json"], { cwd: d })).texto);
    assert.equal(j.estadoGlobal, "declarado_en_chat");
    const t = (await correr([], { cwd: d })).texto;
    assert.match(t, /nada de eso se comprob[oó]/i);
    assert.doesNotMatch(t, /^Estado: LISTO/m);
  });

  test("CA-001-05: con todas confirmadas en terminal el estado sigue siendo listo (--marcar no cambió)", async () => {
    const d = proyecto();
    for (const c of CASILLAS_POR_DEFECTO) await correr(["--marcar", c.id, "--si", "--quien", "Ana"], { cwd: d, terminal: true });
    assert.equal(JSON.parse((await correr(["--json"], { cwd: d })).texto).estadoGlobal, "listo");
  });

  test("CA-001-06: --exigir-revision sale con 1 con declaraciones; --aceptar-declaradas lo admite solo si todo está declarado", async () => {
    const d = proyecto();
    for (const c of CASILLAS_POR_DEFECTO) await correr(["--declarar", c.id, "--si", "--quien", "Ana", "--literal", "sí"], { cwd: d, terminal: false });
    assert.equal((await correr(["--exigir-revision"], { cwd: d })).codigo, 1);
    assert.equal((await correr(["--exigir-revision", "--aceptar-declaradas"], { cwd: d })).codigo, 0);
    const d2 = proyecto();
    await declarar(d2); // solo una: el resto sigue pendiente
    assert.equal((await correr(["--exigir-revision", "--aceptar-declaradas"], { cwd: d2 })).codigo, 1, "con casillas pendientes nunca se admite");
  });

  test("CA-001-07: la ayuda y el informe dicen que el código no puede saber quién escribió la respuesta", async () => {
    assert.match(USO, /--declarar/);
    assert.match(USO, /no puede saber|no se puede saber|no comprueba qui[eé]n/i);
    const d = proyecto();
    await declarar(d);
    assert.match((await correr([], { cwd: d })).texto, /no (puede|se puede) saber|no comprueba qui[eé]n/i);
  });

  test("CA-001-08: los comandos que guían a la persona piden preguntar casilla por casilla antes de usar --declarar", () => {
    for (const f of ["commands/sdd.crear-app.md", "skills/modo-guiado/SKILL.md"]) {
      const t = readFileSync(join(RAIZ, f), "utf8");
      assert.match(t, /--declarar/, f);
      assert.match(t, /casilla por casilla|una por una/i, f);
      assert.match(t, /nunca[^.]*por (tu|su) cuenta|no la (uses|marques) por tu cuenta|sin preguntar/i, f);
    }
  });
});

describe("RF-002: un solo siguiente paso", () => {
  test("CA-002-01: `status` recién instalado manda a la primera orden de la ruta guiada y no a `fragua step discovery`", () => {
    const d = proyectoNode();
    assert.equal(cli(["init"], d).status, 0);
    const r = cli(["status"], d);
    assert.match(r.stdout, /Siguiente paso: \/forge/);
    assert.doesNotMatch(r.stdout, /fragua step discovery|forge step discovery/);
  });

  test("CA-002-02: con un estado.json existente `status` conserva su siguiente paso", () => {
    const d = proyectoNode();
    mkdirSync(join(d, ".sdd"), { recursive: true });
    writeFileSync(join(d, ".sdd", "estado.json"), JSON.stringify({ pipeline_step: "idea", ultima_actualizacion: null }));
    const r = cli(["status"], d);
    assert.match(r.stdout, /Siguiente paso/);
  });
});

describe("RF-003: la guía citada existe", () => {
  test("CA-003-01: el final de `init` cita una ruta que existe en el proyecto", () => {
    const d = proyectoNode();
    const r = cli(["init", "--detalle"], d);
    assert.equal(r.status, 0, r.stderr);
    const cita = /Gu[ií]a de 15 minutos: (\S+)/.exec(r.stdout);
    assert.ok(cita, "init debe citar la guía");
    assert.ok(existsSync(join(d, cita[1])) || /repositorio de Fragua/i.test(r.stdout), `la ruta citada no existe: ${cita[1]}`);
  });
});

describe("RF-004: aprobar spec sin estado", () => {
  test("CA-004-01: sin estado.json sale distinto de 0 y no manda a repetir init", () => {
    const r = cli(["aprobar", "spec"], proyectoNode());
    assert.notEqual(r.status, 0);
    const t = r.stdout + r.stderr;
    assert.match(t, /sdd\.especificar|\/forge/);
    assert.doesNotMatch(t, /ejecuta primero ['"]?(forge|fragua) init/i);
  });
});

describe("RF-005: doctor y la señal de Claude", () => {
  test("CA-005-01: `doctor` conserva el 0 por defecto y `doctor --estricto` sale con 1 si hay problemas", () => {
    const d = proyectoNode();
    const env = { ANTHROPIC_API_KEY: "", OPENAI_API_KEY: "", GEMINI_API_KEY: "", GOOGLE_API_KEY: "", FRAGUA_LLM_PROVIDER: "anthropic" };
    const normal = cli(["doctor"], d, env);
    assert.match(normal.stdout, /problema\(s\) detectado\(s\)/, "este entorno de prueba debe dar al menos un problema (clave ausente)");
    assert.equal(normal.status, 0);
    assert.equal(cli(["doctor", "--estricto"], d, env).status, 1);
  });

  test("CA-005-02: la ayuda de doctor menciona --estricto", () => {
    const r = cli(["doctor", "--help"], proyectoNode());
    assert.match(r.stdout, /--estricto/);
  });

  // Spec 2026-12-02-salidas-y-textos-instalados-honestos (CA-002-03): el terminal de un editor deja de contar como señal
  test("CA-005-03: una señal propia de Claude Code en el entorno evita el aviso de CLI ausente", async () => {
    const { hayOtraSenalDeClaude } = await import("../core/instalacion/senal-claude.js");
    assert.equal(hayOtraSenalDeClaude({}), false);
    assert.equal(hayOtraSenalDeClaude({ CLAUDECODE: "1" }), true);
    assert.equal(hayOtraSenalDeClaude({ CLAUDE_CODE_ENTRYPOINT: "claude-vscode" }), true);
    assert.equal(hayOtraSenalDeClaude({ TERM_PROGRAM: "vscode" }), false);
    assert.equal(hayOtraSenalDeClaude({ TERM_PROGRAM: "Apple_Terminal" }), false);
  });
});

describe("RF-006: el informe dice cómo arreglar cada error", () => {
  test("CA-006-01: todo código de hallazgo que produce el comprobador tiene su «Cómo arreglarlo»", async () => {
    const { COMO_ARREGLARLO } = await import("../core/sitio/arreglos.js");
    const fuente = readFileSync(join(RAIZ, "core", "sitio", "comprobar.js"), "utf8");
    const codigos = new Set([...fuente.matchAll(/\b(?:error|aviso|c\.error|c\.aviso)\(\s*'([a-z_]+)'/g)].map((m) => m[1]));
    assert.ok(codigos.size >= 15, `se esperaban muchos códigos y salieron ${codigos.size}`);
    for (const c of codigos) {
      assert.equal(typeof COMO_ARREGLARLO[c], "string", `falta «Cómo arreglarlo» para ${c}`);
      assert.ok(COMO_ARREGLARLO[c].length >= 20, c);
    }
  });

  test("CA-006-02: el texto conserva el mensaje y añade la explicación; el JSON trae comoArreglarlo", async () => {
    const d = proyecto(BUENA.replace("<p>", '<a href="roto.html">x</a><p>'));
    const t = (await correr([], { cwd: d })).texto;
    assert.match(t, /roto\.html/);
    assert.match(t, /C[oó]mo arreglarlo:/);
    const j = JSON.parse((await correr(["--json"], { cwd: d })).texto);
    assert.equal(typeof j.comprobado.errores[0].comoArreglarlo, "string");
  });
});

describe("RF-007: guía para personas no técnicas", () => {
  test("CA-007-01: docs/CAMINO-LIGERO.md existe, dice lo que no garantiza y no promete publicar ni borrar", () => {
    const ruta = join(RAIZ, "docs", "CAMINO-LIGERO.md");
    assert.ok(existsSync(ruta));
    const t = readFileSync(ruta, "utf8");
    assert.match(t, /sin aprobaci[oó]n verificable/i);
    assert.match(t, /declarada por ti|declarada por la persona/i);
    // La beta.3 está en npm desde el 2026-12-28; la beta.4, no: la guía dice las dos cosas
    assert.match(t, /5\.0\.0-beta\.1 est[aá] en npm desde el 2026-12-07 \(la 5\.0\.0-beta\.3 desde el 2026-12-28; la 5\.0\.0-beta\.4 a[uú]n no\)/);
    assert.match(t, /Windows/);
    assert.match(t, /Linux[^.]*experimental/i);
    assert.match(t, /no garantiza/i);
  });
});
