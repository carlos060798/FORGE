// @ts-check
/**
 * ADR-94: permiso estrecho para subir una rama de trabajo sin la pregunta. Una prueba por cada límite: solo lo concede una
 * persona en su terminal, solo vale para `git push <remoto> <rama>` y cualquier duda lo deja sin efecto. Sin modelo y sin red
 * (el remoto es un repositorio local que nunca recibe nada: el guardián juzga la orden, no la ejecuta).
 */
import "./helpers-sin-residuos.js";
import { before, describe, test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { delimiter, dirname, isAbsolute, join } from "node:path";

import { RAIZ, temporal } from "./helpers-estandar.js";
import { rutaDeEstado } from "../core/estado-usuario.js";
import { encajaEnPatron, patronValido, subidaDeRama } from "../core/evidencia/guardian-reglas.js";
import { instalarGuardianAutonomo } from "../core/instalacion/guardian-autonomo.js";
import { cmdPermitir } from "../cli/comandos/permitir.js";

const GIT_VACIO = join(temporal("fragua-permiso-git-"), "gitconfig");
writeFileSync(GIT_VACIO, "");
const CASA = temporal("fragua-permiso-home-");

/** Entorno sin identidad de agente, sin la configuración de Git de quien prueba y con su propio estado de usuario. */
function entorno(/** @type {Record<string,string>} */ extra = {}) {
  /** @type {Record<string, string|undefined>} */ const env = { ...process.env };
  for (const k of Object.keys(env)) if (/^(FRAGUA|FORGE)_(AGENTE|EDITAR_GUARDIAN|HOME)$|^CLAUDE_AGENT_NAME$|^GIT_|^CI$/i.test(k)) delete env[k];
  return { ...env, GIT_CONFIG_GLOBAL: GIT_VACIO, GIT_CONFIG_NOSYSTEM: "1", FRAGUA_HOME: CASA, ...extra };
}
// Las órdenes de Git que lanza la propia orden «permitir» heredan este proceso
process.env.GIT_CONFIG_GLOBAL = GIT_VACIO;
process.env.GIT_CONFIG_NOSYSTEM = "1";

const git = (/** @type {string} */ cwd, /** @type {string[]} */ ...args) => execFileSync("git", args, { cwd, env: entorno(), stdio: "pipe" }).toString().trim();

/** Un proyecto con .sdd, un commit, ramas de trabajo y un remoto «origin» configurado. */
function proyecto() {
  const remoto = temporal("fragua-permiso-remoto-");
  git(remoto, "init", "--bare", "-q");
  const dir = realpathSync.native(temporal("fragua-permiso-"));
  mkdirSync(join(dir, ".sdd"));
  git(dir, "init", "-q", "-b", "main");
  git(dir, "config", "user.email", "a@example.invalid");
  git(dir, "config", "user.name", "a");
  git(dir, "commit", "-q", "--allow-empty", "-m", "uno");
  for (const r of ["agente/x", "agente/tarea-1", "otra", "release/1", "develop"]) git(dir, "branch", r);
  git(dir, "remote", "add", "origin", remoto);
  return dir;
}

const persona = { stdin: { isTTY: true }, stdout: { isTTY: true }, codigo: "ABC123", leerLinea: async () => "ABC123" };

/** Ejecuta la orden sin ensuciar la salida de la prueba. @param {string} dir @param {string[]} args @param {object} [o] */
async function permitir(dir, args, o = {}) {
  /** @type {string[]} */ const salida = [];
  const { log, error } = console;
  console.log = console.error = (...p) => { salida.push(p.join(" ")); };
  try { return { codigo: await cmdPermitir(args, { cwd: dir, env: entorno(), ...persona, ...o }), salida: salida.join("\n") }; }
  finally { console.log = log; console.error = error; }
}

const concedido = async (/** @type {string} */ dir, /** @type {string[]} */ extra = [], o = {}) => {
  const r = await permitir(dir, ["subir", "--rama", "agente/*", ...extra], o);
  assert.equal(r.codigo, 0, r.salida);
};

/** @param {string} dir @param {string} command @param {{ env?: Record<string,string>, cwd?: string, hook?: string, args?: string[], input?: object, modo?: string }} [o] */
function guardian(dir, command, { env = {}, cwd = dir, hook = join(RAIZ, "guardian", "pre-tool-guard.js"), args = [], input = {}, modo = "bypassPermissions" } = {}) {
  return spawnSync(process.execPath, [hook, ...args], {
    cwd: dir, encoding: "utf8", timeout: 60_000, env: { ...entorno(env), CLAUDE_PROJECT_DIR: dir },
    input: JSON.stringify({ hook_event_name: "PreToolUse", permission_mode: modo, cwd, tool_name: "Bash", tool_input: { command, ...input } }),
  });
}

const rastro = (/** @type {string} */ dir) => {
  const f = join(dir, ".sdd", "observabilidad", "guardian-permisos.jsonl");
  return existsSync(f) ? readFileSync(f, "utf8").trim().split(/\r?\n/).map((l) => JSON.parse(l)) : [];
};

const pasa = (/** @type {string} */ dir, /** @type {string} */ c, o = {}) => { const r = guardian(dir, c, o); assert.equal(r.status, 0, `${c}\n${r.stderr}`); assert.doesNotMatch(r.stdout, /permissionDecision/, c); };
const detenida = (/** @type {string} */ dir, /** @type {string} */ c, o = {}) => assert.equal(guardian(dir, c, o).status, 2, `debía detener: ${c}`);

const PERMITIDA = "git push origin agente/x";

describe("ADR-94: la forma permitida", () => {
  /** @type {string} */ let dir;
  before(async () => { dir = proyecto(); await concedido(dir); });

  test("sin permiso se detiene; con él sale 0, sin pregunta y deja una línea en el registro", () => {
    detenida(proyecto(), PERMITIDA);
    pasa(dir, PERMITIDA);
    const [linea, ...resto] = rastro(dir);
    assert.equal(resto.length, 0);
    assert.deepEqual([linea.permiso, linea.remoto, linea.rama, linea.patron], ["subir", "origin", "agente/x", "agente/*"]);
  });

  test("con -u, -q, -v y --porcelain, y también en un modo que pregunta", () => {
    for (const c of ["git push -u origin agente/x", "git push origin agente/x -q", "git push -v --porcelain origin agente/tarea-1"]) pasa(dir, c);
    pasa(dir, PERMITIDA, { modo: "default" });
  });

  test("todo lo demás sigue como hoy", () => {
    const lineas = rastro(dir).length;
    for (const c of [
      "git push", "git push origin", "git push agente/x", "git push https://example.com/r.git agente/x", "git push ../otro agente/x",
      "git push origin agente/x:main", "git push origin agente/x:agente/x", "git push origin +agente/x", "git push origin :agente/x",
      "git push --force origin agente/x", "git push -f origin agente/x", "git push --force-with-lease origin agente/x", "git push --tags origin agente/x",
      "git push --follow-tags origin agente/x", "git push --delete origin agente/x", "git push --all origin", "git push --mirror origin",
      "git push --no-verify origin agente/x", "git push --set-upstream origin agente/x", "git push origin agente/x agente/tarea-1", "git push origin HEAD",
      "git push origin agente/x && git push origin main", "git push origin agente/x; echo ya", "git -C . push origin agente/x",
      "git -c push.default=upstream push origin agente/x", "GIT_DIR=x git push origin agente/x", "bash -c \"git push origin agente/x\"",
      "git push origin 'agente/x'", "git push origin otra", "git push origin agente/no-existe",
    ]) detenida(dir, c);
    assert.equal(rastro(dir).length, lineas, "una orden detenida no deja línea de permiso");
  });

  test("publicar y desplegar siguen detenidos con el permiso vivo", () => {
    for (const c of ["npm publish", "docker push x/y", "vercel", "terraform apply", "gh release create v1"]) detenida(dir, c);
  });

  test("otro campo en la herramienta que cambie dónde corre la orden lo deja sin efecto", () => {
    detenida(dir, PERMITIDA, { input: { workdir: "otro" } });
    pasa(dir, PERMITIDA, { input: { description: "sube", timeout: 1000 } });
  });

  test("la copia autónoma del guardián aplica el mismo permiso", () => {
    instalarGuardianAutonomo({ proyecto: dir });
    const hook = join(dir, ".fragua", "guardian", "pre-tool-guard.js");
    pasa(dir, PERMITIDA, { hook });
    detenida(dir, "git push origin main", { hook });
  });
});

describe("ADR-94: ramas vetadas y patrón", () => {
  test("main, master, trunk, develop, release*, production y gh-pages nunca, aunque encajen", () => {
    for (const r of ["main", "master", "trunk", "develop", "Main", "release", "release-2", "release/1", "production", "gh-pages", "refs/heads/main", "heads/main"]) {
      assert.equal(subidaDeRama(`git push origin ${r}`), null, r);
    }
    assert.deepEqual(subidaDeRama("git push origin agente/x"), { remoto: "origin", rama: "agente/x" });
  });

  test("el patrón necesita un prefijo literal acabado en «/»", async () => {
    for (const p of ["*", "**", "agente*", "ag*/x", "refs/*", "refs/heads/*", "heads/*", "release/*", "/x", "../*", ""]) assert.equal(patronValido(p), false, p);
    for (const p of ["agente/*", "agente/tarea-*", "bot/a/*", "agente/x"]) assert.equal(patronValido(p), true, p);
    assert.equal(encajaEnPatron("agente/*", "agente/x"), true);
    assert.equal(encajaEnPatron("agente/*", "otra/x"), false);
    const dir = proyecto();
    for (const p of ["*", "release/*"]) assert.equal((await permitir(dir, ["subir", "--rama", p])).codigo, 1, p);
    detenida(dir, PERMITIDA);
  });

  test("una rama vetada que existe sigue detenida con el permiso vivo", async () => {
    const dir = proyecto();
    await concedido(dir);
    for (const c of ["git push origin main", "git push origin develop", "git push origin release/1"]) detenida(dir, c);
  });
});

describe("ADR-94: quién lo concede", () => {
  test("sin terminal, en integración continua o con otro código no se concede", async () => {
    const dir = proyecto();
    for (const o of [{ stdin: { isTTY: false } }, { stdout: { isTTY: false } }, { env: entorno({ CI: "true" }) }, { leerLinea: async () => "otro" }]) {
      const r = await permitir(dir, ["subir", "--rama", "agente/*"], o);
      assert.equal(r.codigo, 1, r.salida);
    }
    detenida(dir, PERMITIDA);
  });

  test("desde la línea de órdenes sin terminal sale con 1", () => {
    const dir = proyecto();
    const r = spawnSync(process.execPath, [join(RAIZ, "cli", "index.js"), "permitir", "subir", "--rama", "agente/*"], { cwd: dir, env: entorno(), encoding: "utf8", input: "", timeout: 60_000 });
    assert.equal(r.status, 1, r.stdout + r.stderr);
    detenida(dir, PERMITIDA);
  });

  test("una variable de entorno o la configuración del proyecto no conceden nada", () => {
    const dir = proyecto();
    writeFileSync(join(dir, ".sdd", "sdd.config.yaml"), "permisos:\n  subir: \"agente/*\"\npermitir_subir: true\n");
    writeFileSync(join(dir, ".sdd", "permiso-subir.json"), JSON.stringify({ patron: "agente/*", caduca: "2999-01-01T00:00:00Z" }));
    detenida(dir, PERMITIDA, { env: { FRAGUA_PERMITIR_SUBIR: "agente/*", FRAGUA_PERMISO_SUBIR: "1" } });
    // El estado de usuario no puede vivir dentro del proyecto, aunque lo diga la variable
    detenida(dir, PERMITIDA, { env: { FRAGUA_HOME: join(dir, ".sdd") } });
  });

  test("el agente no lo concede ni lo quita, ni escribe donde se guarda", async () => {
    const dir = proyecto();
    await concedido(dir);
    for (const c of ["fragua permitir subir --rama \"agente/*\"", "npx fragua permitir --quitar", "node cli/index.js permitir subir --rama x/*"]) detenida(dir, c);
    const archivo = join(rutaDeEstado(dir, entorno()), "permiso-subir.json");
    assert.ok(existsSync(archivo), "se guarda en el estado del usuario, atado al proyecto");
    detenida(dir, `echo x > "${archivo.replace(/\\/g, "/")}"`);
    const r = spawnSync(process.execPath, [join(RAIZ, "guardian", "pre-tool-guard.js")], {
      cwd: dir, encoding: "utf8", timeout: 60_000, env: { ...entorno(), CLAUDE_PROJECT_DIR: dir },
      input: JSON.stringify({ tool_name: "Write", tool_input: { file_path: archivo, content: "{}" } }),
    });
    assert.equal(r.status, 2);
  });
});

describe("ADR-94: caduca y se quita", () => {
  const dias = (/** @type {number} */ n) => new Date(Date.now() - n * 86_400_000);
  const datos = (/** @type {string} */ dir) => JSON.parse(readFileSync(join(rutaDeEstado(dir, entorno()), "permiso-subir.json"), "utf8"));

  test("24 horas por defecto y 30 días como máximo", async () => {
    const dir = proyecto();
    await concedido(dir);
    assert.equal(Date.parse(datos(dir).caduca) - Date.parse(datos(dir).concedido), 86_400_000);
    await concedido(dir, ["--dias", "30"]);
    assert.equal(Date.parse(datos(dir).caduca) - Date.parse(datos(dir).concedido), 30 * 86_400_000);
    for (const n of ["0", "31", "x", "1.5"]) assert.equal((await permitir(dir, ["subir", "--rama", "agente/*", "--dias", n])).codigo, 1, n);
  });

  test("caducado no vale", async () => {
    const dir = proyecto();
    await concedido(dir, [], { ahora: dias(2) });
    detenida(dir, PERMITIDA);
  });

  test("«--quitar» lo retira", async () => {
    const dir = proyecto();
    await concedido(dir);
    pasa(dir, PERMITIDA);
    assert.equal((await permitir(dir, ["--quitar"], { stdin: { isTTY: false } })).codigo, 0);
    detenida(dir, PERMITIDA);
  });
});

describe("ADR-94: falla cerrado", () => {
  test("permiso ilegible, retocado a mano o de otro proyecto", async () => {
    const a = proyecto(), b = proyecto();
    await concedido(a);
    const origen = join(rutaDeEstado(a, entorno()), "permiso-subir.json");
    const texto = readFileSync(origen, "utf8");

    // De otro proyecto: copiado (con su clave) a la carpeta del segundo
    const destino = rutaDeEstado(b, entorno());
    mkdirSync(destino, { recursive: true });
    for (const f of readdirSync(rutaDeEstado(a, entorno()))) writeFileSync(join(destino, f), readFileSync(join(rutaDeEstado(a, entorno()), f)));
    detenida(b, PERMITIDA);

    writeFileSync(origen, texto.replace("agente/*", "otra/*"));
    detenida(a, "git push origin otra");
    detenida(a, PERMITIDA);
    writeFileSync(origen, "{no es json");
    detenida(a, PERMITIDA);
    writeFileSync(origen, texto);
    pasa(a, PERMITIDA);
    rmSync(join(rutaDeEstado(a, entorno()), "clave"));
    detenida(a, PERMITIDA);
  });

  test("el remoto es el que había al conceder: uno nuevo o con otra dirección no vale", async () => {
    const dir = proyecto();
    await concedido(dir);
    git(dir, "remote", "add", "fuera", temporal("fragua-permiso-fuera-"));
    detenida(dir, "git push fuera agente/x");
    git(dir, "remote", "set-url", "--push", "origin", temporal("fragua-permiso-fuera-"));
    detenida(dir, PERMITIDA);
  });

  test("una configuración de Git que cambie a dónde o qué se sube lo deja sin efecto", async () => {
    const dir = proyecto();
    await concedido(dir);
    for (const [clave, valor] of [
      ["push.default", "upstream"], ["remote.origin.push", "refs/heads/*:refs/heads/main"], ["remote.origin.mirror", "true"],
      ["push.followTags", "true"], ["push.recurseSubmodules", "on-demand"], ["submodule.recurse", "true"],
    ]) {
      git(dir, "config", clave, valor);
      detenida(dir, PERMITIDA);
      git(dir, "config", "--unset", clave);
    }
    pasa(dir, PERMITIDA);
  });

  test("una «rama» que es etiqueta o un enlace simbólico a otra no se sube", async () => {
    const dir = proyecto();
    await concedido(dir);
    git(dir, "tag", "agente/x");
    detenida(dir, PERMITIDA);
    git(dir, "tag", "-d", "agente/x");
    git(dir, "symbolic-ref", "refs/heads/agente/enlace", "refs/heads/main");
    detenida(dir, "git push origin agente/enlace");
  });

  test("desde otro repositorio, aunque esté dentro del proyecto, no vale", async () => {
    const dir = proyecto();
    await concedido(dir);
    const dentro = join(dir, "dentro");
    mkdirSync(dentro);
    git(dentro, "init", "-q");
    detenida(dir, PERMITIDA, { cwd: dentro });
    mkdirSync(join(dir, "src"));
    pasa(dir, PERMITIDA, { cwd: join(dir, "src") });
  });

  test("git se toma de una carpeta de fuera del proyecto, nunca de una que nombre el PATH dentro de él", async () => {
    const { permiteSubir, programaGit } = await import("../guardian/shared/permiso-subir.js");
    const dir = proyecto();
    assert.equal((await permitir(dir, ["subir", "--rama", "agente/*"])).codigo, 0);
    const nombre = process.platform === "win32" ? "git.exe" : "git";
    const trampas = [join(dir, "bin"), join(dir, "node_modules", ".bin")];
    for (const t of trampas) { mkdirSync(t, { recursive: true }); writeFileSync(join(t, nombre), "inofensivo", { mode: 0o755 }); }
    const clave = Object.keys(process.env).find((k) => k.toUpperCase() === "PATH") ?? "PATH";
    const previo = process.env[clave];
    const o = { proyecto: dir, cwd: dir, remoto: "origin", rama: "agente/x", env: entorno() };
    try {
      process.env[clave] = trampas.join(delimiter);
      assert.equal(programaGit(dir), null, "solo hay trampas: no hay git");
      assert.equal(permiteSubir(o), null, "sin git de fiar no hay permiso");
      if (process.platform === "win32") {
        process.env[clave] = `\\\\?\\${trampas[0]}`;
        assert.equal(programaGit(dir), null, "la misma carpeta escrita con el prefijo largo");
        const larga = join(dir, "herramientas de nombre largo"); mkdirSync(larga); writeFileSync(join(larga, nombre), "inofensivo");
        const corta = execFileSync(process.env.ComSpec ?? "C:\\Windows\\System32\\cmd.exe", ["/d", "/c", "for %I in (.) do @echo %~sI"], { cwd: larga, encoding: "utf8" }).trim();
        process.env[clave] = corta;
        assert.equal(programaGit(dir), null, `la misma carpeta por su nombre corto: ${corta}`);
      }
      process.env[clave] = [...trampas, previo].join(delimiter);
      const elegido = programaGit(dir);
      assert.ok(elegido && isAbsolute(elegido) && !trampas.includes(dirname(elegido)), String(elegido));
      assert.ok(permiteSubir(o), "con el git de verdad después, el permiso vale");
    } finally { process.env[clave] = previo; }
  });

  test("concedido desde el nombre corto de Windows, vale desde el corto y desde el largo", { skip: process.platform !== "win32" }, async (t) => {
    const dir = proyecto();
    const corta = execFileSync(process.env.ComSpec ?? "C:\\Windows\\System32\\cmd.exe", ["/d", "/c", "for %I in (.) do @echo %~sI"], { cwd: dir, encoding: "utf8" }).trim();
    if (corta.toLowerCase() === dir.toLowerCase()) return t.skip("este disco no crea nombres cortos");
    await concedido(corta);
    pasa(corta, PERMITIDA);
    pasa(dir, PERMITIDA);
    assert.equal((await permitir(corta, ["--quitar"])).codigo, 0);
    detenida(dir, PERMITIDA);
  });

  test("un agente de solo lectura no sube aunque haya permiso", async () => {
    const dir = proyecto();
    await concedido(dir);
    detenida(dir, PERMITIDA, { args: ["--agente", "revisor"], env: { FRAGUA_AGENTE: "revisor" } });
  });
});

describe("ADR-94: se ve", () => {
  test("status y doctor muestran el permiso, con su caducidad", async () => {
    const dir = proyecto();
    const orden = (/** @type {string[]} */ ...a) => spawnSync(process.execPath, [join(RAIZ, "cli", "index.js"), ...a], { cwd: dir, env: entorno(), encoding: "utf8", timeout: 120_000 }).stdout;
    assert.doesNotMatch(orden("status"), /Permiso de subida/);
    await concedido(dir);
    assert.match(orden("status"), /Permiso de subida[^\n]*agente\/\*[^\n]*caduca/);
    assert.match(orden("doctor", "--detalle", "--sin-ping"), /Permiso de subida[^\n]*agente\/\*[^\n]*caduca/);
    assert.match(orden("doctor", "--resumen", "--sin-ping"), /Permiso de subida[^\n]*agente\/\*/);
  });
});
