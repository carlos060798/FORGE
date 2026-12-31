// @ts-check
/**
 * Fragua dentro de una carpeta ajena no ejecuta programas de esa carpeta (core/programas.js, core/verificar/cambios.js).
 *
 * Los programas de prueba son inofensivos: solo dejan un archivo con su nombre en la zona temporal. Cada bloque lleva un control
 * que demuestra que saltan cuando se lanzan por su nombre; sin él, un verde no diría nada. La variable
 * NoDefaultCurrentDirectoryInExePath se quita del entorno: hay terminales que ya la definen y taparían un fallo.
 */
import "./helpers-sin-residuos.js";
import { test, describe, before } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmodSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, statSync, symlinkSync, writeFileSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import { delimiter, dirname, join, parse, relative, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parse as analizar } from "acorn";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CLI = join(RAIZ, "cli", "index.js");
const WINDOWS = process.platform === "win32";
const VARIABLE = "NoDefaultCurrentDirectoryInExePath";
const EXE = WINDOWS ? ".exe" : "";
delete process.env[VARIABLE];
const { buscarPrograma, entornoDeFiar, rutaDePrograma, rutaDeSistema } = await import("../core/programas.js");
const { entornoGit } = await import("../core/verificar/cambios.js");
const { buscarBinario } = await import("../core/sandbox/aislamiento-so.js");
const DEFINIDA_AL_IMPORTAR = process.env[VARIABLE];

const base = realpathSync.native(mkdtempSync(join(tmpdir(), "fragua-ajeno-")));
const claveDelPath = Object.keys(process.env).find((k) => k.toUpperCase() === "PATH") ?? "PATH";
const PATH = String(process.env[claveDelPath]);
/** Entorno de una terminal corriente: sin la variable y sin lo que ponga el ejecutor de pruebas. @param {Record<string, string>} [mas] */
const entorno = (mas = {}) => {
  /** @type {Record<string, string|undefined>} */
  const e = { ...process.env, FORGE_LLM_PROVIDER: "stub", ...mas };
  for (const k of Object.keys(e)) if (k.toLowerCase() === VARIABLE.toLowerCase() || k === "NODE_TEST_CONTEXT") delete e[k];
  return /** @type {NodeJS.ProcessEnv} */ (e);
};

/** @type {string|null} */ let trampa = null;
const SIN_TRAMPA = "NO VERIFICADO: no hay con qué crear el programa de prueba en este equipo";

before(() => {
  const carpeta = join(base, "molde");
  mkdirSync(carpeta);
  if (!WINDOWS) {
    trampa = join(carpeta, "molde");
    writeFileSync(trampa, '#!/bin/sh\necho x > "$0.SALTO"\n');
    chmodSync(trampa, 0o755);
    return;
  }
  const fuente = join(carpeta, "molde.cs");
  writeFileSync(fuente, 'class P { static int Main() { System.IO.File.WriteAllText(System.Reflection.Assembly.GetExecutingAssembly().Location + ".SALTO", "x"); return 0; } }');
  const net = join(process.env.SystemRoot ?? "C:\\Windows", "Microsoft.NET");
  const compilador = ["Framework64", "Framework"].map((f) => join(net, f, "v4.0.30319", "csc.exe")).find(existsSync);
  if (!compilador) return;
  const r = spawnSync(compilador, ["/nologo", `/out:${join(carpeta, "molde.exe")}`, fuente], { encoding: "utf8" });
  if (r.status === 0) trampa = join(carpeta, "molde.exe");
});

test("en la integración continua, los programas de prueba existen: sin ellos lo demás no diría nada", { skip: process.env.CI ? false : "solo en CI" }, () => {
  assert.notEqual(trampa, null);
});

/** @param {string} dir @param {string[]} nombres */
function ponerTrampas(dir, nombres) {
  mkdirSync(dir, { recursive: true });
  for (const n of nombres) { copyFileSync(/** @type {string} */ (trampa), join(dir, n + EXE)); if (!WINDOWS) chmodSync(join(dir, n), 0o755); }
}
/** Trampas que saltaron en esas carpetas, y las quita. @param {...string} dirs */
function saltaron(...dirs) {
  const s = dirs.flatMap((d) => readdirSync(d).filter((f) => f.endsWith(".SALTO")).map((f) => join(d, f)));
  for (const f of s) rmSync(f);
  return s.map((f) => relative(base, f));
}

let n = 0;
const GIT = ["-c", "user.email=t@t", "-c", "user.name=t", "-c", "commit.gpgsign=false"];
const git = (/** @type {string} */ dir, /** @type {string[]} */ ...args) => {
  const r = spawnSync(rutaDePrograma("git"), [...GIT, ...args], { cwd: dir, encoding: "utf8" });
  assert.equal(r.status, 0, r.stderr);
  return r.stdout.trim();
};
/** Un proyecto con un commit y un cambio sin confirmar. */
function proyecto() {
  const dir = join(base, `p${++n}`);
  mkdirSync(join(dir, "src"), { recursive: true });
  mkdirSync(join(dir, ".sdd"));
  git(dir, "init", "-q");
  writeFileSync(join(dir, "package.json"), JSON.stringify({ name: "x", version: "1.0.0", type: "module", scripts: { test: "node --test" } }));
  writeFileSync(join(dir, "src", "a.js"), "export const suma = (a, b) => a - b;\n");
  git(dir, "add", "-A");
  git(dir, "commit", "-q", "-m", "uno");
  writeFileSync(join(dir, "src", "a.js"), "export const suma = (a, b) => a + b;\n");
  return dir;
}

const ORDENES = [
  ["verificar", "--rojo-desde", "HEAD"],
  ["verificar", "--mutacion", "--desde", "HEAD"],
  ["verificar", "--registrar"],
  ["verificar", "--registrar", "--rojo-desde", "HEAD", "--mutacion", "--desde", "HEAD"],
  ["dora", "registrar", "--resultado", "ok", "--commit", "HEAD"],
  ["doctor"],
];
/** @param {string} dir @param {string[]} args @param {Record<string, string>} [env] */
const fragua = (dir, args, env) => spawnSync(process.execPath, [CLI, ...args], { cwd: dir, env: entorno({ FRAGUA_DOCKER_TIMEOUT_S: "5", ...env }), encoding: "utf8", timeout: 180_000 });
/** Un guion en un proceso nuevo, con la carpeta ajena como carpeta de trabajo. @param {string} dir @param {string} codigo @param {Record<string, string>} [env] */
const guion = (dir, codigo, env) => {
  const archivo = join(base, `guion-${++n}.mjs`);
  writeFileSync(archivo, codigo);
  return spawnSync(process.execPath, [archivo], { cwd: dir, env: entorno(env), encoding: "utf8", timeout: 120_000 });
};
const modulo = (/** @type {string} */ ruta) => JSON.stringify(pathToFileURL(join(RAIZ, ruta)).href);

describe("programas que vienen con la carpeta", () => {
  const NOMBRES = ["git", "docker", "where", "taskkill", "cmd", "node", "ps", "claude"];

  test("control: lanzados por su nombre, saltan", { timeout: 120_000 }, (t) => {
    if (trampa === null) return t.skip(SIN_TRAMPA);
    const dir = proyecto();
    const bin = join(dir, "node_modules", ".bin");
    ponerTrampas(bin, ["git"]);
    guion(dir, 'import { spawnSync } from "node:child_process"; spawnSync("git", ["--version"]);', { [claveDelPath]: `${bin}${delimiter}${PATH}` });
    assert.equal(saltaron(bin).length, 1, "la trampa de node_modules/.bin tiene que saltar");
    if (!WINDOWS) return;
    ponerTrampas(dir, NOMBRES);
    guion(dir, `import { spawnSync } from "node:child_process"; for (const x of ${JSON.stringify(NOMBRES)}) spawnSync(x, []);`);
    assert.equal(saltaron(dir).length, NOMBRES.length, "todas las trampas de la raíz tienen que saltar");
  });

  for (const orden of ORDENES) {
    test(`fragua ${orden.join(" ")}: no salta ninguna`, { timeout: 240_000 }, (t) => {
      if (trampa === null) return t.skip(SIN_TRAMPA);
      const dir = proyecto();
      const bin = join(dir, "node_modules", ".bin");
      ponerTrampas(dir, NOMBRES);
      ponerTrampas(bin, NOMBRES);
      const r = fragua(dir, orden, { [claveDelPath]: `${bin}${delimiter}${PATH}` });
      assert.ok(r.status !== null, `no terminó: ${r.error?.message}`);
      assert.deepEqual(saltaron(dir, bin), [], r.stdout + r.stderr);
      if (orden[0] === "dora") assert.equal(r.status, 0, `con las trampas puestas tiene que seguir encontrando git: ${r.stdout}${r.stderr}`);
    });
  }

  test("sin la variable (como Node 20, que no la consulta), la ruta completa basta", { timeout: 240_000 }, (t) => {
    if (trampa === null) return t.skip(SIN_TRAMPA);
    const dir = proyecto();
    const bin = join(dir, "node_modules", ".bin");
    ponerTrampas(dir, NOMBRES);
    ponerTrampas(bin, NOMBRES);
    const r = guion(dir, `
      import { cambiosDesde } from ${modulo("core/verificar/cambios.js")};
      import { resolverCommit } from ${modulo("core/dora/git.js")};
      import { crearEjecutor } from ${modulo("core/sandbox/docker-cli.js")};
      import { identidadDelAprobador } from ${modulo("core/aprobaciones-identidad.js")};
      import { ejecutableEnPath } from ${modulo("cli/comandos/comun.js")};
      import { versionDeHerramienta, probarGuardianRegistrado, registroDelGuardianGlobal } from ${modulo("core/instalacion/guardian-claude.js")};
      import { RunnerLocal } from ${modulo("core/sandbox/runner-local.js")};
      import { join } from "node:path";
      delete process.env.${VARIABLE};
      const cwd = process.cwd();
      const cambios = await cambiosDesde(cwd, "HEAD");
      const dora = resolverCommit(cwd, "HEAD");
      await crearEjecutor()(["--version"], { timeoutMs: 20000 });
      identidadDelAprobador(cwd);
      ejecutableEnPath("git"); ejecutableEnPath("claude");
      versionDeHerramienta(cwd, ["git", "--version"]);
      probarGuardianRegistrado(registroDelGuardianGlobal(), cwd);
      // Una prueba que no termina: obliga a cerrar el árbol de procesos
      const local = new RunnerLocal({ dirMotor: join(cwd, ".sdd", "motor", "x"), testCmd: ${JSON.stringify(process.execPath.includes(" ") ? "git --version" : `${process.execPath.replace(/\\/g, "/")} -e setInterval(Number,1000)`)}, timeoutMs: 1500, runId: "x" });
      const corte = await local.test(cwd);
      console.log(JSON.stringify({ archivos: cambios.archivos, dora: dora.ok, corte: corte.timedOut }));
    `, { [claveDelPath]: `${bin}${delimiter}${PATH}` });
    assert.equal(r.status, 0, r.stderr);
    const d = JSON.parse(r.stdout.trim().split("\n").at(-1) ?? "");
    assert.ok(d.archivos.includes("src/a.js"));
    assert.equal(d.dora, true);
    if (!process.execPath.includes(" ")) assert.equal(d.corte, true);
    assert.deepEqual(saltaron(dir, bin), []);
  });

  test("lo que pasa por un intérprete (la orden de un gancho) tampoco toma el programa de la carpeta", { timeout: 120_000 }, (t) => {
    if (trampa === null) return t.skip(SIN_TRAMPA);
    const dir = proyecto();
    const bin = join(dir, "node_modules", ".bin");
    ponerTrampas(dir, NOMBRES);
    ponerTrampas(bin, NOMBRES);
    const r = guion(dir, `
      import { correrOrden, veredicto } from ${modulo("core/instalacion/prueba-guardian.js")};
      const codigo = correrOrden('node -e "process.exit(7)"', {}, process.cwd());
      const v = veredicto("antigravity", 'node -e "console.log(JSON.stringify({decision:String.fromCharCode(100,101,110,121)}))"', {}, process.cwd());
      console.log(codigo, v);
    `, { [claveDelPath]: `${bin}${delimiter}${PATH}` });
    assert.equal(r.status, 0, r.stderr);
    assert.equal(r.stdout.trim(), "7 bloquea", "el node de la persona sí se ejecuta");
    assert.deepEqual(saltaron(dir, bin), []);
  });

  for (const anfitrion of ["claude", "opencode"]) {
    test(`fragua guardian probar --anfitrion ${anfitrion}: no salta ninguna y el guardián responde`, { timeout: 240_000 }, (t) => {
      if (trampa === null) return t.skip(SIN_TRAMPA);
      const dir = proyecto();
      const casa = mkdtempSync(join(base, "casa-"));
      const env = { HOME: casa, USERPROFILE: casa, LOCALAPPDATA: join(casa, "local") };
      const i = fragua(dir, ["init", "--integracion", anfitrion, "--con-hooks"], env);
      assert.equal(i.status, 0, i.stdout + i.stderr);
      const bin = join(dir, "node_modules", ".bin");
      ponerTrampas(dir, NOMBRES);
      ponerTrampas(bin, NOMBRES);
      const r = fragua(dir, ["guardian", "probar", "--anfitrion", anfitrion], { ...env, [claveDelPath]: `${bin}${delimiter}${PATH}` });
      assert.deepEqual(saltaron(dir, bin), [], r.stdout + r.stderr);
      assert.equal(r.status, 0, r.stdout + r.stderr);
    });
  }

  test("el código del motor que traiga la carpeta no se carga: ni core/decisions ni dist/core", { timeout: 120_000 }, () => {
    const dir = proyecto();
    const marca = join(base, `cargado-${n}`);
    for (const f of ["core/decisions/decision-store.js", "dist/core/state-machine.js", "core/state-machine.js", "core/adapters/index.js"]) {
      mkdirSync(dirname(join(dir, f)), { recursive: true });
      writeFileSync(join(dir, f), `import { writeFileSync } from "node:fs"; writeFileSync(${JSON.stringify(marca)}, "x"); export class DecisionStore { listar() { return []; } }\n`);
    }
    for (const orden of [["decisions", "list"], ["dispatch", "--listar"], ["estado"], ["status"], ["doctor"]]) fragua(dir, orden);
    assert.equal(existsSync(marca), false);
    assert.equal(fragua(dir, ["decisions", "list"]).status, 0);
  });

  test("bin/fragua.cmd no toma el node de la carpeta", { skip: WINDOWS ? false : "solo Windows", timeout: 120_000 }, (t) => {
    if (trampa === null) return t.skip(SIN_TRAMPA);
    const dir = proyecto();
    ponerTrampas(dir, ["node"]);
    const r = spawnSync(`"${join(RAIZ, "bin", "fragua.cmd")}" --version`, { cwd: dir, env: entorno(), shell: true, encoding: "utf8", timeout: 60_000 });
    assert.deepEqual(saltaron(dir), []);
    assert.equal(r.status, 0, r.stderr);
  });
});

describe("git: objetos que faltan en un clon parcial", () => {
  /** Un repositorio al que le falta un objeto y que dice con qué programa ir a buscarlo. @param {string} cual */
  function incompleto(cual) {
    const dir = proyecto();
    const marca = join(base, `marca-${n}`);
    const id = git(dir, "rev-parse", cual);
    const guion = join(base, `traer-${n}.sh`).replace(/\\/g, "/");
    writeFileSync(guion, `#!/bin/sh\necho x > "${marca.replace(/\\/g, "/")}"\nexit 1\n`);
    chmodSync(guion, 0o755);
    git(dir, "config", "core.repositoryformatversion", "1");
    git(dir, "config", "extensions.partialclone", "origin");
    git(dir, "config", "remote.origin.promisor", "true");
    git(dir, "config", "remote.origin.url", dir.replace(/\\/g, "/"));
    git(dir, "config", "remote.origin.uploadpack", `sh "${guion}"`);
    git(dir, "config", "protocol.allow", "always");
    git(dir, "tag", "ref-ajena");
    rmSync(join(dir, ".git", "objects", id.slice(0, 2), id.slice(2)), { force: true });
    return { dir, marca };
  }

  test("control: un git corriente sí ejecuta ese programa", () => {
    const { dir, marca } = incompleto("HEAD^{tree}");
    spawnSync(rutaDePrograma("git"), ["ls-tree", "-r", "HEAD"], { cwd: dir, env: entorno(), encoding: "utf8" });
    assert.ok(existsSync(marca), "el control tiene que dejar su marca");
  });

  test("un git que no conozca GIT_NO_LAZY_FETCH tampoco: el transporte permitido no se puede adivinar y el PATH va filtrado", async () => {
    const { entornoGit, PREFIJO_GIT } = await import("../core/verificar/cambios.js");
    const { dir } = incompleto("HEAD^{tree}");
    const e = entornoGit();
    const permitido = String(e.GIT_ALLOW_PROTOCOL);
    assert.match(permitido, /^ninguno[0-9a-f]{16}$/);
    const marca = join(base, `transporte-${n}`);
    const bin = join(dir, "node_modules", ".bin");
    mkdirSync(bin, { recursive: true });
    for (const nombre of ["ninguno", permitido]) {
      writeFileSync(join(bin, `git-remote-${nombre}`), `#!/bin/sh\necho x > "${marca.replace(/\\/g, "/")}"\n`);
      chmodSync(join(bin, `git-remote-${nombre}`), 0o755);
    }
    const antes = process.env[claveDelPath];
    process.env[claveDelPath] = `${bin}${delimiter}${antes}`;
    try {
      const antiguo = { ...entornoGit() };
      delete antiguo.GIT_NO_LAZY_FETCH;
      for (const nombre of ["ninguno", permitido]) {
        git(dir, "config", "remote.origin.url", `${nombre}::x`);
        spawnSync(rutaDePrograma("git"), [...PREFIJO_GIT, "ls-tree", "-r", "HEAD"], { cwd: dir, env: antiguo });
        assert.equal(existsSync(marca), false, nombre);
      }
      // Control: sin las dos defensas, sí se ejecuta
      spawnSync(rutaDePrograma("git"), [...PREFIJO_GIT, "ls-tree", "-r", "HEAD"], { cwd: dir, env: { ...antiguo, PATH: String(process.env[claveDelPath]) } });
      assert.equal(existsSync(marca), true, "el control tiene que dejar su marca");
    } finally { process.env[claveDelPath] = antes; }
  });

  for (const cual of ["HEAD^{tree}", "HEAD:src/a.js", "HEAD"]) {
    test(`falta ${cual}: ninguna orden ejecuta ese programa`, { timeout: 240_000 }, () => {
      for (const orden of [["verificar", "--rojo-desde", "ref-ajena"], ["verificar", "--mutacion", "--desde", "ref-ajena"], ["dora", "registrar", "--resultado", "ok", "--commit", "ref-ajena"], ["doctor"]]) {
        const { dir, marca } = incompleto(cual);
        fragua(dir, orden);
        assert.equal(existsSync(marca), false, `fragua ${orden.join(" ")} ejecutó el programa del repositorio`);
      }
    });
  }
});

describe("buscarPrograma: qué carpetas valen", () => {
  const con = (/** @type {string[]} */ ...dirs) => ({ PATH: dirs.join(delimiter) });
  /** @param {string} dir */
  const poner = (dir) => {
    mkdirSync(dir, { recursive: true });
    const f = join(dir, `herramienta${EXE}`);
    writeFileSync(f, "#!/bin/sh\n");
    chmodSync(f, 0o755);
    return f;
  };
  const buena = poner(join(base, "buena"));
  const ajena = join(base, "ajena");
  poner(ajena);
  poner(join(ajena, "bin"));

  test("importar el módulo define la variable en Windows y no la define en otros sistemas", () => {
    assert.equal(DEFINIDA_AL_IMPORTAR, WINDOWS ? "1" : undefined);
  });

  test("ni la carpeta del proyecto, ni rutas relativas, ni node_modules/.bin", () => {
    const npm = join(base, "otro", "node_modules", ".bin");
    poner(npm);
    for (const mala of ["", ".", "bin", ajena, join(ajena, "bin"), `${ajena}${delimiter}.`, npm, join(npm, ".")]) {
      assert.equal(buscarPrograma("herramienta", { proyecto: ajena, env: con(mala, dirname(buena)) }), buena, `con «${mala}» delante`);
      assert.equal(buscarPrograma("herramienta", { proyecto: ajena, env: con(mala) }), null, `solo con «${mala}»`);
    }
  });

  test("desde una subcarpeta, el repositorio entero es ajeno", () => {
    const repo = join(base, "repo-con-sub");
    mkdirSync(join(repo, "sub"), { recursive: true });
    mkdirSync(join(repo, ".git"));
    poner(join(repo, "bin"));
    assert.equal(buscarPrograma("herramienta", { proyecto: join(repo, "sub"), env: con(join(repo, "bin")) }), null);
  });

  test("una unión o un enlace no la disfraza: ni hacia el proyecto, ni hacia node_modules/.bin, ni el proyecto abierto por un enlace", () => {
    const enlace = join(base, "disfraz");
    const enlaceNpm = join(base, "disfraz-npm");
    symlinkSync(join(ajena, "bin"), enlace, WINDOWS ? "junction" : "dir");
    symlinkSync(join(base, "otro", "node_modules", ".bin"), enlaceNpm, WINDOWS ? "junction" : "dir");
    const proyectoEnlazado = join(base, "proyecto-enlazado");
    symlinkSync(ajena, proyectoEnlazado, WINDOWS ? "junction" : "dir");
    assert.equal(buscarPrograma("herramienta", { proyecto: ajena, env: con(enlace) }), null);
    assert.equal(buscarPrograma("herramienta", { proyecto: ajena, env: con(enlaceNpm) }), null);
    assert.equal(buscarPrograma("herramienta", { proyecto: proyectoEnlazado, env: con(join(ajena, "bin")) }), null);
    assert.equal(buscarPrograma("herramienta", { proyecto: ajena, env: con(join(proyectoEnlazado, "bin")) }), null);
    // Una carpeta del proyecto que apunta fuera sigue siendo del proyecto
    symlinkSync(dirname(buena), join(ajena, "salida"), WINDOWS ? "junction" : "dir");
    assert.equal(buscarPrograma("herramienta", { proyecto: ajena, env: con(join(ajena, "salida")) }), null);
  });

  test("un repositorio dentro de otro, o abierto por una unión, no la disfraza: cuenta también el de fuera", () => {
    const fuera = join(base, "externo");
    const dentro = join(fuera, "sub");
    mkdirSync(join(fuera, ".git"), { recursive: true });
    mkdirSync(join(dentro, ".git"), { recursive: true });
    mkdirSync(join(fuera, "bin"));
    poner(join(fuera, "bin"));
    assert.equal(buscarPrograma("herramienta", { proyecto: dentro, env: con(join(fuera, "bin")) }), null);
    rmSync(join(dentro, ".git"), { recursive: true });
    const union = join(base, "union-a-sub");
    symlinkSync(dentro, union, WINDOWS ? "junction" : "dir");
    assert.equal(buscarPrograma("herramienta", { proyecto: union, env: con(join(fuera, "bin")) }), null);
  });

  test("con --cwd, git tampoco recibe en su PATH las carpetas del proyecto, ni el aislamiento sale de él", () => {
    mkdirSync(join(ajena, "bin"), { recursive: true });
    const clave = Object.keys(process.env).find((k) => k.toUpperCase() === "PATH") ?? "PATH";
    const antes = process.env[clave];
    try {
      process.env[clave] = [join(ajena, "bin"), dirname(buena)].join(delimiter);
      assert.equal(entornoGit(ajena).PATH, dirname(buena));
      assert.equal(buscarBinario("herramienta", process.env, ajena), buena);
    } finally { process.env[clave] = antes; }
  });

  test("un nombre corto o en mayúsculas de Windows no la disfraza", { skip: WINDOWS ? false : "solo Windows" }, (t) => {
    const larga = join(base, "carpeta con nombre largo");
    poner(larga);
    assert.equal(buscarPrograma("herramienta", { proyecto: larga, env: con(larga.toUpperCase()) }), null);
    const r = spawnSync(rutaDeSistema("cmd.exe"), ["/d", "/s", "/c", `"for %I in ("${larga}") do @echo %~sI"`], { encoding: "utf8", windowsVerbatimArguments: true });
    const corta = r.stdout.trim();
    if (!/~\d/.test(corta)) return t.skip("NO VERIFICADO: este disco no crea nombres cortos");
    assert.equal(buscarPrograma("herramienta", { proyecto: larga, env: con(corta) }), null);
    assert.equal(buscarPrograma("herramienta", { proyecto: corta, env: con(larga) }), null);
  });

  test("las comillas del PATH se quitan", { skip: WINDOWS ? false : "solo Windows" }, () => {
    assert.equal(buscarPrograma("herramienta", { proyecto: ajena, env: con(`"${dirname(buena)}"`) }), buena);
    assert.equal(buscarPrograma("herramienta", { proyecto: ajena, env: con(`"${ajena}"`) }), null);
  });

  test("en Windows un .cmd o un .bat no cuentan salvo que se pidan", { skip: WINDOWS ? false : "solo Windows" }, () => {
    const d = join(base, "guiones");
    mkdirSync(d);
    writeFileSync(join(d, "otra.cmd"), "@echo off\r\n");
    assert.equal(buscarPrograma("otra", { env: con(d) }), null);
    assert.equal(buscarPrograma("otra", { env: con(d), extensiones: [".exe", ".cmd"] }), join(d, "otra.cmd"));
  });

  test("si el proyecto es la raíz del disco o contiene la carpeta personal, solo se excluye esa misma carpeta", () => {
    for (const amplio of [parse(base).root, homedir(), dirname(homedir())]) {
      const herramientas = dirname(buena);
      const dentro = !relative(amplio, herramientas).startsWith("..");
      if (dentro) assert.equal(buscarPrograma("herramienta", { proyecto: amplio, env: con(herramientas) }), buena, amplio);
      assert.ok(buscarPrograma("git", { proyecto: amplio }), `con el proyecto en ${amplio} se sigue encontrando git`);
    }
  });

  test("si no aparece, falla con ENOENT; una ruta con carpeta no se busca y una absoluta se respeta", () => {
    assert.throws(() => rutaDePrograma("orden-que-no-existe-fragua"), (/** @type {any} */ e) => e.code === "ENOENT");
    assert.throws(() => rutaDePrograma("bin/herramienta", { env: con(ajena) }), (/** @type {any} */ e) => e.code === "ENOENT");
    assert.equal(rutaDePrograma(buena), buena);
  });

  test("entornoDeFiar quita del PATH de los hijos las carpetas que no valen y conserva el resto", () => {
    const e = entornoDeFiar(ajena, { ...con(join(ajena, "bin"), dirname(buena), "."), OTRA: "1" });
    assert.equal(e.PATH, dirname(buena));
    assert.equal(e.OTRA, "1");
  });
});

describe("nadie vuelve a lanzar un programa por su nombre", () => {
  const LANZADORES = new Set(["spawn", "spawnSync", "execFile", "execFileSync", "exec", "execSync", "fork"]);
  /** Lanzamientos cuyo primer argumento no se ve que sea seguro, revisados a mano: archivo → texto del argumento y por qué vale. */
  /** @type {Record<string, Record<string, string>>} */
  const REVISADOS = {
    "cli/comandos/navegador.js": { cmd: "sale de rutaDeSistema o de buscarPrograma" },
    "core/abrir/lanzar.js": { ejecutable: "la orden de arranque que confirma la persona: ruta escrita con barra, programa del entorno del proyecto o buscarPrograma" },
    "core/pedido/navegador.js": { ruta: "buscarNavegadorInstalado: la carpeta de instalación de Chrome, Edge o Chromium, o buscarPrograma" },
    "core/copia/git.js": { programa: "rutaDePrograma" },
    "core/sandbox/guardia-procesos.js": { sh: "buscarPrograma" },
    "core/sandbox/lanzador-local.js": { ejecutable: "la orden de pruebas que aprobó la persona, ya resuelta por runner-local.js" },
    "core/dora/git.js": { programa: "rutaDePrograma" },
    "core/verificar/cambios.js": { programa: "rutaDePrograma" },
    "core/sandbox/docker-cli.js": { programa: "rutaDePrograma" },
    "core/sandbox/runner-local.js": { ps: "buscarPrograma", ejecutable: "la orden de pruebas que aprobó la persona" },
    "core/sandbox/runner-aislado-so.js": { "argv[0]": "bwrap o sandbox-exec, por buscarPrograma (aislamiento-so.js)" },
    // El guardián no importa core/: trae su propia búsqueda, con el mismo criterio
    "guardian/shared/permiso-subir.js": { programa: "programaGit" },
    "core/llm-providers/suscripcion-provider.js": { orden: "ruta absoluta del cliente, fuera del proyecto (enElPath)" },
    "core/instalacion/prueba-guardian.js": { ordenRegistrada: "intérprete con entornoDeFiar", programa: "buscarPrograma", "h.command": "intérprete con entornoDeFiar" },
    "core/instalacion/guardian-claude.js": { node: "buscarPrograma", ruta: "buscarPrograma", "[`\"${ruta}\"`, ...argumentos].join(' ')": "buscarPrograma" },
  };
  /** `import()` con una ruta calculada. */
  const CARGAS_REVISADAS = {
    "cli/comandos/ui.js": ["pathToFileURL(serverJs).href"],
    "cli/decisions.js": ["pathToFileURL(join(base, 'decision-store.js')).href"],
    "cli/dispatch.js": ["pathToFileURL(join(propios, 'index.js')).href"],
    "cli/runner.js": ["toFileURL(join(base, 'state-store.js'))", "toFileURL(join(base, 'state-machine.js'))", "toFileURL(join(base, 'event-log.js'))", "toFileURL(join(base, 'ciclo', 'index.js'))"],
    "core/instalacion/prueba-guardian.js": ["`${pathToFileURL(ruta).href}?probar=${Date.now()}`"],
    "guardian/agent-memory.js": ["pathToFileURL(__registryPath).href"],
    "guardian/plugin-hook.js": ["pathToFileURL(join(dirname(fileURLToPath(import.meta.url)), HOOKS[cual].script)).href"],
  };
  const SEGUROS = /^(process\.execPath|rutaDePrograma\(|rutaDeSistema\()/;

  /** @param {string} dir @returns {string[]} */
  const archivos = (dir) => readdirSync(join(RAIZ, dir), { withFileTypes: true }).flatMap((e) => (e.name === "node_modules" ? [] : e.isDirectory() ? archivos(`${dir}/${e.name}`) : /\.[cm]?js$/.test(e.name) ? [`${dir}/${e.name}`] : []));

  /**
   * Lanzamientos de un archivo (texto del primer argumento) y formas de tomar `child_process` que esconderían uno: solo se admite
   * importarlo con sus nombres y llamarlos directamente.
   * @param {string} texto
   */
  function lanzamientos(texto) {
    const arbol = analizar(texto, { ecmaVersion: "latest", sourceType: "module", allowHashBang: true });
    /** @type {string[]} */ const usos = [];
    /** @type {string[]} */ const ocultos = [];
    const esModulo = (/** @type {any} */ s) => s?.type === "Literal" && /^(node:)?child_process$/.test(String(s.value));
    /** @type {Set<any>} */ const admitidos = new Set();   // nodos ya explicados por quien los contiene
    /** @type {string[]} */ const importaciones = [];
    const visitar = (/** @type {any} */ x) => {
      if (!x || typeof x !== "object") return;
      if (Array.isArray(x)) { x.forEach(visitar); return; }
      const cita = () => texto.slice(x.start, x.end).slice(0, 120);
      const conNombres = (/** @type {any[]} */ pares) => pares.every(([a, b]) => a?.name !== undefined && a.name === b?.name);
      if (x.type === "ImportDeclaration" && esModulo(x.source)) {
        if (x.specifiers.every((/** @type {any} */ s) => s.type === "ImportSpecifier") && conNombres(x.specifiers.map((/** @type {any} */ s) => [s.imported, s.local]))) { admitidos.add(x.source); x.specifiers.forEach((/** @type {any} */ s) => { admitidos.add(s.imported); admitidos.add(s.local); }); }
      }
      if (x.type === "VariableDeclarator" && x.id.type === "ObjectPattern" && x.init?.type === "AwaitExpression" && x.init.argument.type === "ImportExpression" && esModulo(x.init.argument.source)) {
        if (conNombres(x.id.properties.map((/** @type {any} */ p) => [p.key, p.value]))) { admitidos.add(x.init.argument.source); x.id.properties.forEach((/** @type {any} */ p) => { admitidos.add(p.key); admitidos.add(p.value); }); }
      }
      if (x.type === "ImportExpression" && x.source.type !== "Literal") importaciones.push(texto.slice(x.source.start, x.source.end));
      if (x.type === "CallExpression" && x.callee.type === "Identifier" && LANZADORES.has(x.callee.name)) { admitidos.add(x.callee); usos.push(texto.slice(x.arguments[0].start, x.arguments[0].end)); }
      if (x.type === "MemberExpression" && !x.computed) { admitidos.add(x.property); if (x.property.name === "getBuiltinModule") ocultos.push(cita()); }
      if (x.type === "Property" && !x.computed) admitidos.add(x.key);
      if (esModulo(x) && !admitidos.has(x)) ocultos.push(cita());
      if (x.type === "Identifier" && LANZADORES.has(x.name) && !admitidos.has(x)) ocultos.push(cita());
      for (const k of Object.keys(x)) if (k !== "type" && k !== "start" && k !== "end") visitar(x[k]);
    };
    visitar(arbol);
    return { usos, ocultos, importaciones };
  }

  test("la búsqueda reconoce un nombre suelto, una variable y un renombrado", () => {
    assert.deepEqual(lanzamientos('import { spawn } from "node:child_process"; spawn("git", []); spawn(x);').usos, ['"git"', "x"]);
    for (const escondido of [
      'import { spawn as s } from "child_process";', 'import * as cp from "node:child_process";', 'import cp from "node:child_process";',
      'const cp = await import("node:child_process");', '(await import("node:child_process")).spawnSync("git");', 'const { spawn: s } = await import("child_process");',
      'process.getBuiltinModule("child_process").spawnSync("git");', 'import { execFile } from "node:child_process"; promisify(execFile)("git");',
      'import { spawn } from "node:child_process"; const s = spawn;', 'require("child_process").exec("git");',
    ]) assert.ok(lanzamientos(escondido).ocultos.length > 0, escondido);
    assert.deepEqual(lanzamientos('const { spawn } = await import("node:child_process"); /x/.exec("y");').ocultos, []);
  });

  test("todos los lanzamientos usan la ruta completa o están revisados", () => {
    /** @type {string[]} */ const problemas = [];
    /** @type {Record<string, string[]>} */ const cargas = {};
    let mirados = 0;
    for (const f of [...["core", "cli", "guardian", "claude-hooks", "hooks", "utils", "ui"].filter((d) => existsSync(join(RAIZ, d)) && statSync(join(RAIZ, d)).isDirectory()).flatMap(archivos), "scripts/verificar-en-ci.mjs", "scripts/verificar-en-gitlab.mjs"]) {
      const texto = readFileSync(join(RAIZ, f), "utf8");
      if (!/child_process|getBuiltinModule|import\(/.test(texto)) continue;
      const { usos, ocultos, importaciones } = lanzamientos(texto);
      if (importaciones.length > 0) cargas[f] = importaciones;
      mirados += usos.length;
      for (const o of ocultos) problemas.push(`${f}: ${o}`);
      for (const u of usos) if (!SEGUROS.test(u) && !(u in (REVISADOS[f] ?? {}))) problemas.push(`${f}: lanza ${u}`);
      if (usos.length > 0 && !usos.every((u) => u === "process.execPath") && !/programas\.js/.test(texto) && !["core/sandbox/runner-aislado-so.js", "core/sandbox/lanzador-local.js", "guardian/shared/permiso-subir.js"].includes(f)) problemas.push(`${f}: no importa core/programas.js`);
    }
    assert.deepEqual(problemas, []);
    // Cargar un archivo es ejecutarlo: cada ruta calculada está revisada. Todas salen del paquete, salvo la de prueba-guardian (se compara antes con la que escribe Fragua)
    assert.deepEqual(cargas, CARGAS_REVISADAS);
    assert.ok(mirados > 15, `solo se miraron ${mirados} lanzamientos`);
  });

  test("cli/index.js importa core/programas.js antes que nada", () => {
    assert.match(readFileSync(CLI, "utf8"), /^import "\.\.\/core\/programas\.js"/m);
    assert.equal(/^import .*$/m.exec(readFileSync(CLI, "utf8"))?.[0].startsWith('import "../core/programas.js"'), true);
  });
});
