// @ts-check
/**
 * Verificación de cierre 2026-12-05, V2-3: la copia del guardián dependía del fin de línea. En un clon con `core.autocrlf=true` Git la
 * reescribía con CRLF, no coincidía byte a byte con el paquete y en Codex y Antigravity (donde la orden de Fragua convierte el fallo del hook en bloqueo) se bloqueaban todas las acciones.
 *
 * Decisión: (1) `init` (y `update`, si ya hay copia) escribe en `.gitattributes` un bloque con encabezado de Fragua que marca las
 * copias como `-text` (Git no las convierte), solo en repositorios de Git y sin pisar lo de la persona; `desinstalar` quita solo esas
 * líneas. (2) La comprobación NO se relaja: sigue siendo byte a byte; si lo único que difiere es el fin de línea, el mensaje lo dice
 * (causa y remedio), pero sigue sin ejecutarse ni dar por buena la copia.
 */
import "./helpers-sin-residuos.js";
import { test, describe, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { anadirLineasDeCopias, ENCABEZADO_GITATTRIBUTES, lineasDeCopias, quitarLineasDeCopias } from "../core/instalacion/gitattributes.js";
import { compararConElPaquete } from "../core/instalacion/integridad-guardian.js";
import { verificarCopia } from "../core/evidencia/sello-guardian.js";

const CLI = join(dirname(fileURLToPath(import.meta.url)), "..", "cli", "index.js");
const LINEA_FRAGUA = ".fragua/guardian/** -text";
const CR = String.fromCharCode(13);
const CRLF = CR + "\n";
const escapar = (/** @type {string} */ t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** @type {string} */ let base;
before(() => { base = realpathSync(mkdtempSync(join(tmpdir(), "fragua-eol-"))); });
after(() => { rmSync(base, { recursive: true, force: true }); });

let n = 0;
/** @param {string} cwd @param {string[]} args */
function fragua(cwd, args) {
  const casa = join(base, "casa");
  mkdirSync(casa, { recursive: true });
  // E1-12: confirmar el borrado exige una persona en un terminal; aquí se inyecta
  const orden = args[0] === "desinstalar" && args[1] === "--confirmar"
    ? [join(dirname(CLI), "..", "tests", "ayudas", "desinstalar-con-persona.mjs"), join(dirname(CLI), "comandos", "desinstalar.js")]
    : [CLI, ...args];
  const r = spawnSync(process.execPath, orden, { cwd, encoding: "utf8", timeout: 120_000, env: { ...process.env, HOME: casa, USERPROFILE: casa, FRAGUA_HOME: join(casa, "estado"), FORGE_LLM_PROVIDER: "stub" } });
  return { status: r.status, salida: (r.stdout ?? "") + (r.stderr ?? "") };
}
/** @param {string} cwd @param {string[]} args */
const git = (cwd, args) => spawnSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", ...args], { cwd, encoding: "utf8" });
/** Proyecto nuevo, con o sin repositorio y con un `.gitattributes` previo opcional */
function proyecto(/** @type {{ git?: boolean, atributos?: string }} */ { git: conGit = true, atributos: previo } = {}) {
  const p = join(base, `p${n++}`);
  mkdirSync(p, { recursive: true });
  if (conGit) git(p, ["init", "-q"]);
  if (previo !== undefined) writeFileSync(join(p, ".gitattributes"), previo);
  return p;
}
const atributos = (/** @type {string} */ p) => readFileSync(join(p, ".gitattributes"), "utf8");
/** Cambia el fin de línea al contrario del que trae el texto (CRLF en un árbol de Windows con autocrlf, LF en la CI) */
const otroFin = (/** @type {string} */ t) => (t.includes(CRLF) ? t.replaceAll(CRLF, "\n") : t.replaceAll("\n", CRLF));
const carpeta = (/** @type {string} */ p) => join(p, ".fragua", "guardian");
/** Todos los archivos de una carpeta, con su ruta relativa y `/` */
const archivosDe = (/** @type {string} */ dir, prefijo = "") => readdirSync(dir, { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? archivosDe(join(dir, d.name), `${prefijo}${d.name}/`) : [`${prefijo}${d.name}`]));

describe("las líneas (módulo puro)", () => {
  test("añadir es idempotente, completa el bloque y respeta lo de la persona", () => {
    const suyo = "* text=auto\n*.png binary\n";
    const a = anadirLineasDeCopias(suyo, lineasDeCopias([".fragua/guardian"]));
    assert.ok(a.texto.startsWith(suyo));
    assert.ok(a.texto.endsWith(`${ENCABEZADO_GITATTRIBUTES}\n${LINEA_FRAGUA}\n`), a.texto);
    assert.equal(anadirLineasDeCopias(a.texto, lineasDeCopias([".fragua/guardian"])).cambiado, false);
    const b = anadirLineasDeCopias(a.texto, lineasDeCopias([".fragua/guardian", ".claude/hooks"]));
    assert.equal(b.texto.split(ENCABEZADO_GITATTRIBUTES).length, 2, "un solo bloque");
    assert.match(b.texto, /\.claude\/hooks\/pre-tool-guard\.js -text/);
  });
  test("conserva el fin de línea CRLF de la persona", () => {
    const a = anadirLineasDeCopias(`* text=auto${CRLF}`, [LINEA_FRAGUA]);
    assert.equal(a.texto.replaceAll(CRLF, "").includes("\n"), false, "no mezcla finales de línea");
  });
  test("quitar deja solo lo de la persona, también la línea suya dentro del bloque", () => {
    const suyo = "* text=auto\n";
    const a = anadirLineasDeCopias(suyo, lineasDeCopias([".fragua/guardian", ".claude/hooks"])).texto;
    assert.equal(quitarLineasDeCopias(a).texto, suyo);
    const q2 = quitarLineasDeCopias(a.replace(`${LINEA_FRAGUA}\n`, `${LINEA_FRAGUA}\n*.dat -text\n`));
    assert.match(q2.texto, /\*\.dat -text/);
    assert.doesNotMatch(q2.texto, /\.fragua\/guardian/);
    assert.equal(quitarLineasDeCopias("* text=auto\n").cambiado, false);
  });
  test("solo se nombran archivos del guardián, no `.claude/hooks/` entero (puede llevar hooks de la persona)", () => {
    for (const l of lineasDeCopias([".claude/hooks"])) assert.doesNotMatch(l, /^\.claude\/hooks\/\*\*/, l);
  });
});

describe("init y el .gitattributes", () => {
  test("en un repositorio escribe el bloque y Git deja de convertir la copia", () => {
    const p = proyecto();
    const r = fragua(p, ["init", "--integracion", "codex"]);
    assert.equal(r.status, 0, r.salida);
    assert.match(atributos(p), new RegExp(`^${escapar(ENCABEZADO_GITATTRIBUTES)}`, "m"));
    const attr = git(p, ["check-attr", "text", "--", ".fragua/guardian/entrada.js", ".fragua/guardian/shared/config.js", ".fragua/guardian/SELLO.json"]).stdout;
    assert.equal((attr.match(/text: unset/g) ?? []).length, 3, attr);
  });

  test("sin repositorio no crea el archivo", () => {
    const p = proyecto({ git: false });
    const r = fragua(p, ["init", "--integracion", "codex"]);
    assert.equal(r.status, 0, r.salida);
    assert.equal(existsSync(join(p, ".gitattributes")), false);
  });

  test("no pisa el de la persona (ni su `* text=auto eol=crlf`) y repetir no cambia nada", () => {
    const suyo = "* text=auto eol=crlf\n*.sh text eol=lf\n";
    const p = proyecto({ atributos: suyo });
    fragua(p, ["init", "--integracion", "codex"]);
    assert.ok(atributos(p).startsWith(suyo));
    // el bloque va después de `* text=auto`: Git da prioridad a la última línea que coincide
    const attr = git(p, ["check-attr", "text", "--", ".fragua/guardian/entrada.js"]).stdout;
    assert.match(attr, /text: unset/, attr);
    const antes = readFileSync(join(p, ".gitattributes"));
    fragua(p, ["init", "--integracion", "codex"]);
    assert.ok(readFileSync(join(p, ".gitattributes")).equals(antes));
  });

  test("Claude Code: solo los archivos del guardián de .claude/hooks, no la carpeta entera", () => {
    const p = proyecto();
    fragua(p, ["init", "--integracion", "claude"]);
    const attr = git(p, ["check-attr", "text", "--", ".claude/hooks/pre-tool-guard.js", ".claude/hooks/shared/entorno.js", ".claude/hooks/mi-hook.sh"]).stdout;
    assert.match(attr, /pre-tool-guard\.js: text: unset/);
    assert.match(attr, /shared\/entorno\.js: text: unset/);
    assert.match(attr, /mi-hook\.sh: text: unspecified/);
  });

  test("`update` lo añade a una instalación hecha antes", () => {
    const p = proyecto();
    fragua(p, ["init", "--integracion", "codex"]);
    rmSync(join(p, ".gitattributes"));
    const r = fragua(p, ["update", "--integracion", "codex"]);
    assert.equal(r.status, 0, r.salida);
    assert.match(atributos(p), /\.fragua\/guardian\/\*\* -text/);
  });
});

describe("el caso real: un clon con core.autocrlf=true", () => {
  /** Instala, versiona (sin que Git convierta nada al añadir) y clona con `core.autocrlf=true`. `enLF`: deja la copia con LF antes de versionarla. */
  function clonConAutocrlf(/** @type {{ conAtributos: boolean, enLF?: boolean }} */ { conAtributos, enLF = false }) {
    const origen = proyecto();
    assert.equal(fragua(origen, ["init", "--integracion", "codex"]).status, 0);
    if (!conAtributos) rmSync(join(origen, ".gitattributes"));
    if (enLF) for (const a of archivosDe(carpeta(origen))) { const r = join(carpeta(origen), ...a.split("/")); writeFileSync(r, readFileSync(r, "utf8").replaceAll(CRLF, "\n")); }
    git(origen, ["-c", "core.autocrlf=false", "add", "-A"]);
    assert.equal(git(origen, ["-c", "core.autocrlf=false", "commit", "-q", "-m", "x"]).status, 0);
    const clon = join(base, `clon${n++}`);
    const r = git(base, ["clone", "-q", "-c", "core.autocrlf=true", origen, clon]);
    assert.equal(r.status, 0, r.stderr);
    return { origen, clon };
  }

  test("sin el bloque, Git cambia el fin de línea de la copia al clonar (el problema)", () => {
    const { origen, clon } = clonConAutocrlf({ conAtributos: false, enLF: true });
    const a = readFileSync(join(carpeta(origen), "entrada.js")), b = readFileSync(join(carpeta(clon), "entrada.js"));
    assert.equal(a.includes(CRLF), false);
    assert.equal(b.includes(CRLF), true, "Git debería haber convertido a CRLF");
  });

  test("con el bloque, el clon conserva los mismos bytes en todos los archivos y la copia coincide con el paquete", () => {
    const { origen, clon } = clonConAutocrlf({ conAtributos: true });
    for (const a of archivosDe(carpeta(origen))) {
      assert.ok(readFileSync(join(carpeta(origen), ...a.split("/"))).equals(readFileSync(join(carpeta(clon), ...a.split("/")))), `${a} cambió al clonar`);
    }
    const r = compararConElPaquete("codex", carpeta(clon));
    assert.deepEqual(r.diferencias, []);
    assert.equal(r.coincide, true);
    assert.equal(verificarCopia(carpeta(clon)).estado, "al-dia");
  });
});

describe("la comprobación sigue siendo exacta y ahora explica la causa", () => {
  /** Instala codex y cambia el fin de línea de los archivos indicados */
  function copiaConOtroFin(/** @type {string[]} */ archivos) {
    const p = proyecto({ git: false });
    assert.equal(fragua(p, ["init", "--integracion", "codex"]).status, 0);
    for (const a of archivos) {
      const ruta = join(carpeta(p), ...a.split("/"));
      writeFileSync(ruta, otroFin(readFileSync(ruta, "utf8")));
    }
    return p;
  }

  test("un archivo con otro fin de línea NO se da por bueno, y el mensaje dice que es el fin de línea y el remedio", () => {
    const p = copiaConOtroFin(["entrada.js"]);
    const r = compararConElPaquete("codex", carpeta(p));
    assert.equal(r.coincide, false);
    assert.match(r.diferencias.join(" "), /entrada\.js \(solo cambia el fin de l[ií]nea\)/);
    const s = verificarCopia(carpeta(p));
    assert.equal(s.estado, "modificada");
    assert.match(s.motivo, /fin de l[ií]nea/);
    assert.match(s.motivo, /fragua update/);
  });

  test("el hook real sigue bloqueando (rc=2) y dice la causa", () => {
    const p = copiaConOtroFin(["entrada.js", "shared/config.js"]);
    const ev = JSON.stringify({ tool_name: "shell", tool_input: { command: "echo hola" }, hook_event_name: "PreToolUse", cwd: p });
    const r = spawnSync(process.execPath, [join(carpeta(p), "entrada.js"), "--anfitrion", "codex"], { input: ev, cwd: p, encoding: "utf8", timeout: 30_000 });
    assert.equal(r.status, 2, r.stdout + r.stderr);
    assert.match(r.stderr + r.stdout, /fin de l[ií]nea/);
  });

  test("código añadido junto a un cambio de fin de línea NO se presenta como «solo fin de línea»", () => {
    const p = copiaConOtroFin(["entrada.js"]);
    const ruta = join(carpeta(p), "entrada.js");
    writeFileSync(ruta, readFileSync(ruta, "utf8") + `${CRLF}globalThis.x = 1;${CRLF}`);
    const r = compararConElPaquete("codex", carpeta(p));
    assert.equal(r.coincide, false);
    assert.doesNotMatch(r.diferencias.join(" "), /solo cambia el fin de l[ií]nea/);
    assert.doesNotMatch(verificarCopia(carpeta(p)).motivo, /solo cambia el fin de l[ií]nea/);
  });

  test("un CR suelto (en JavaScript separa líneas) tampoco cuenta como «solo fin de línea»", () => {
    const p = copiaConOtroFin([]);
    const ruta = join(carpeta(p), "entrada.js");
    writeFileSync(ruta, readFileSync(ruta, "utf8").replace("\n", CR));
    const r = compararConElPaquete("codex", carpeta(p));
    assert.equal(r.coincide, false);
    assert.doesNotMatch(r.diferencias.join(" "), /solo cambia el fin de l[ií]nea/);
  });
});

describe("desinstalar", () => {
  test("quita solo las líneas de Fragua y deja lo de la persona", () => {
    const suyo = "* text=auto\n*.png binary\n";
    const p = proyecto({ atributos: suyo });
    fragua(p, ["init", "--integracion", "codex"]);
    assert.notEqual(atributos(p), suyo);
    const r = fragua(p, ["desinstalar", "--confirmar"]);
    assert.equal(r.status, 0, r.salida);
    assert.equal(atributos(p), suyo);
  });

  test("si el archivo solo tenía las líneas de Fragua, lo borra", () => {
    const p = proyecto();
    fragua(p, ["init", "--integracion", "codex"]);
    assert.ok(existsSync(join(p, ".gitattributes")));
    const r = fragua(p, ["desinstalar", "--confirmar"]);
    assert.equal(r.status, 0, r.salida);
    assert.equal(existsSync(join(p, ".gitattributes")), false);
  });
});
