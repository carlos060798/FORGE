// @ts-check
/**
 * uv.lock y poetry.lock (spec 2026-12-29-gestores-y-monorepos, requisitos 002 y 003), sin Docker: qué entra en la construcción
 * y qué se le pide a pip. Con Docker real: tests/gestores-docker.test.js.
 */
import { test, describe, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { bloqueoDe } from "../core/sandbox/gestores.js";
import { admitePython, PYTHON, requisitosDePoetry } from "../core/sandbox/instalacion-python.js";
import { detectStack } from "../core/stack-detector.js";
import { DockerCli } from "../core/sandbox/docker-cli.js";
import { comprobarProyecto, IMAGENES_BASE, prepararImagen } from "../core/sandbox/preparar-imagen.js";
import { PROYECTOS } from "./fixtures/gestores-proyectos.mjs";

const base = mkdtempSync(join(tmpdir(), "forge-python-"));
after(() => rmSync(base, { recursive: true, force: true }));
let n = 0;
const carpeta = (/** @type {Record<string, string>} */ a) => { const dir = join(base, `p${++n} ñ`); for (const [k, v] of Object.entries(a)) { mkdirSync(dirname(join(dir, k)), { recursive: true }); writeFileSync(join(dir, k), v); } return dir; };

/** @param {string} cwd */
async function preparar(cwd) {
  /** @type {Record<string, string>} */ const contexto = {};
  const cli = new DockerCli({ ejecutar: async (args) => {
    if (args[0] !== "build") return { code: 1, stdout: "", stderr: "", timedOut: false };
    const d = args[args.length - 1];
    for (const e of readdirSync(d, { recursive: true, withFileTypes: true })) if (e.isFile()) contexto[join(e.parentPath, e.name).slice(d.length + 1).replaceAll("\\", "/")] = readFileSync(join(e.parentPath, e.name), "utf8");
    return { code: 0, stdout: "", stderr: "", timedOut: false };
  } });
  const r = await prepararImagen({ cwd, lenguaje: "python", cli, dirConstruccion: join(base, `ctx${++n}`) });
  return { ...r, contexto, dockerfile: contexto.Dockerfile };
}
const ESTRICTO = "pip install --no-cache-dir --disable-pip-version-check --no-deps --only-binary=:all: --require-hashes";
const { "uv.lock": UV, "pyproject.toml": PROY_UV } = PROYECTOS.uv;
const { "poetry.lock": POETRY } = PROYECTOS.poetry;
/** Un poetry.lock de juguete. @param {string} paquetes @param {string} [formato] @param {string} [mas] */
const lock = (paquetes, formato = "2.1", mas = "") => `${paquetes}\n${mas}[metadata]\nlock-version = "${formato}"\npython-versions = ">=3.10"\ncontent-hash = "x"\n`;
const H = "a".repeat(64);
const paquete = (/** @type {string} */ nombre, mas = "", archivo = `${nombre}-1.0-py3-none-any.whl`) => `[[package]]\nname = "${nombre}"\nversion = "1.0"\n${mas}files = [\n    {file = "${archivo}", hash = "sha256:${H}"},\n]\n`;
const requisitos = (/** @type {string} */ t) => { const r = requisitosDePoetry(t); assert.ok("requisitos" in r, JSON.stringify(r)); return r.requisitos.replaceAll(` --hash=sha256:${H}`, "").trim().split("\n"); };
const motivo = (/** @type {string} */ t) => { const r = requisitosDePoetry(t); return "motivo" in r ? r.motivo : null; };

describe("requisito 002: uv y Poetry instalan lo de su bloqueo", () => {
  test("CA-002-01: uv se fija por versión y huella, exporta sin red y sin tocar el bloqueo, y pip exige las huellas", async () => {
    const cwd = carpeta(PROYECTOS.uv);
    assert.equal(bloqueoDe(cwd, "python")?.motivo, null);
    assert.equal(comprobarProyecto(cwd, "python", "pytest -q"), null, "ya no hace falta requirements.txt");
    const r = await preparar(cwd);
    assert.equal(r.sinBloqueo, undefined);
    assert.match(r.dockerfile, /echo 'uv==\d+\.\d+\.\d+ (?:--hash=sha256:[0-9a-f]{64} ?){2}'/);
    assert.match(r.dockerfile, /UV_NO_CONFIG=1 UV_OFFLINE=1 .*uv export --quiet --frozen --no-emit-project --all-groups/);
    assert.equal(r.dockerfile.split(ESTRICTO).length - 1, 2, "uv y las dependencias, con las mismas restricciones");
    assert.match(r.dockerfile, /^ENV PYTHONPATH=\/deps\/work\/src:\/deps\/work$/m);
  });

  test("CA-002-01: poetry.lock se convierte en versiones exactas con huella; lo de otros sistemas lleva su condición", async () => {
    const cwd = carpeta(PROYECTOS.poetry);
    assert.equal(bloqueoDe(cwd, "python")?.motivo, null);
    assert.equal(comprobarProyecto(cwd, "python", "pytest -q"), null);
    const r = await preparar(cwd);
    const lineas = r.contexto["proyecto/requisitos.txt"].trim().split("\n");
    assert.ok(lineas.some((l) => /^idna==3\.6 --hash=sha256:[0-9a-f]{64} --hash=/.test(l)));
    assert.ok(lineas.some((l) => /^colorama==0\.4\.6 ; sys_platform == "win32" --hash=/.test(l)));
    assert.ok(lineas.every((l) => / --hash=sha256:/.test(l)));
    assert.ok(r.dockerfile.includes(`${ESTRICTO} -r /tmp/requisitos.txt`));
  });

  test("CA-002-01: las condiciones de poetry.lock: por grupo, por extra y las que no se entienden", () => {
    const g = (/** @type {string} */ grupos, /** @type {string} */ marcas) => `groups = [${grupos}]\nmarkers = ${marcas}\n`;
    assert.deepEqual(requisitos(lock(paquete("a", g('"main", "dev"', '{main = "os_name == \\"nt\\"", dev = "python_version < \\"3.11\\""}')))), ['a==1.0 ; (os_name == "nt") or (python_version < "3.11")']);
    assert.deepEqual(requisitos(lock(paquete("a", g('"main", "dev"', '{main = "os_name == \\"nt\\""}')))), ["a==1.0"], "un grupo sin condición lo necesita siempre");
    assert.deepEqual(requisitos(lock(paquete("a", g('"main"', '"extra == \\"test\\""')) + paquete("b", g('"main"', '"extra == \\"gpu\\""')))), ['a==1.0 ; python_version >= "3"', 'b==1.0 ; python_version < "3"']);
    for (const rara of ['"os_name == \\"nt\\" --index-url x"', '"\\n-r /etc/passwd"', '["x"]']) assert.match(String(motivo(lock(paquete("a", g('"main"', rara))))), /condición de a que Fragua no reconoce/, rara);
  });

  test("CA-002-01: el formato 2.0, sin condiciones: fuera lo opcional y lo de otros sistemas; con dos versiones no se elige", () => {
    const t = lock(paquete("a") + paquete("op", "optional = true\n") + paquete("t", "optional = true\n") + paquete("w", "", "w-1.0-cp312-win_amd64.whl"), "2.0", '[extras]\ntest = ["t"]\ngpu = ["op"]\n\n');
    assert.deepEqual(requisitos(t), ["a==1.0", "t==1.0"]);
    assert.match(String(motivo(lock(paquete("a") + paquete("a"), "2.0"))), /dos versiones de a/);
  });

  test("CA-002-01: con pytest en el bloqueo se prueba con pytest, aunque pyproject.toml lo pida en una lista de una línea", () => {
    for (const cual of ["uv", "poetry"]) assert.equal(detectStack(carpeta(PROYECTOS[cual])).test_cmd, "python -m pytest", cual);
    assert.equal(detectStack(carpeta({ "pyproject.toml": PROY_UV.replace("pytest", "tox"), "poetry.lock": lock(paquete("a")) })).test_cmd, "python -m unittest discover");
  });

  test("CA-002-02: cambiar el bloqueo, y nada más, da otra imagen", async () => {
    for (const [cual, archivo] of [["uv", "uv.lock"], ["poetry", "poetry.lock"]]) {
      const a = await preparar(carpeta(PROYECTOS[cual]));
      assert.equal(a.imagen, (await preparar(carpeta(PROYECTOS[cual]))).imagen, cual);
      const b = await preparar(carpeta({ ...PROYECTOS[cual], [archivo]: PROYECTOS[cual][archivo].replace('version = "3.6"', 'version = "3.7"') }));
      assert.notEqual(a.imagen, b.imagen, cual);
    }
  });

  test("CA-002-03: lo que no se puede respetar se dice, y sin requirements.txt el mensaje lleva el motivo", () => {
    for (const [que, archivos, re] of /** @type {[string, Record<string, string>, RegExp][]} */ ([
      ["uv, índice privado", { "pyproject.toml": PROY_UV, "uv.lock": UV.replaceAll("https://pypi.org/simple", "https://x.example/simple") }, /no viene de PyPI/],
      ["uv, git", { "pyproject.toml": PROY_UV, "uv.lock": `${UV}\n[[package]]\nname = "g"\nversion = "1"\nsource = { git = "https://x/y" }\n` }, /^g no viene de PyPI/],
      ["uv, varios paquetes", { "pyproject.toml": PROY_UV, "uv.lock": `${UV}\n[manifest]\nmembers = [\n    "a",\n]\n` }, /varios paquetes de Python/],
      ["uv, otro Python", { "pyproject.toml": PROY_UV, "uv.lock": UV.replace('requires-python = ">=3.10"', 'requires-python = ">=3.13"') }, /pide Python >=3\.13 y el entorno aislado usa 3\.12/],
      ["Poetry 1", { "pyproject.toml": PROY_UV, "poetry.lock": lock(paquete("a"), "1.1") }, /formato de Poetry/],
      ["Poetry, otro origen", { "pyproject.toml": PROY_UV, "poetry.lock": lock(`${paquete("a")}\n[package.source]\ntype = "git"\n`) }, /^a no viene de PyPI/],
      ["Poetry sin huellas", { "pyproject.toml": PROY_UV, "poetry.lock": lock('[[package]]\nname = "a"\nversion = "1.0"\nfiles = []\n') }, /no trae las huellas de a/],
      ["Poetry con un nombre que es una opción", { "pyproject.toml": PROY_UV, "poetry.lock": lock(paquete("a").replace('name = "a"', 'name = "--pre"')) }, /no reconoce/],
    ])) {
      const cwd = carpeta(archivos);
      assert.match(String(bloqueoDe(cwd, "python")?.motivo), re, que);
      assert.match(String(comprobarProyecto(cwd, "python", "pytest")), /No se puede usar (?:uv|poetry)\.lock: /, que);
    }
  });

  test("CA-002-03: pytest que falta en el bloqueo se dice antes de gastar nada; un bloqueo vacío usa la imagen base", async () => {
    const cwd = carpeta({ "pyproject.toml": PROY_UV, "poetry.lock": lock(paquete("a")) });
    assert.match(String(comprobarProyecto(cwd, "python", "python -m pytest")), /poetry\.lock no lo trae/);
    assert.equal(comprobarProyecto(cwd, "python", "python -m unittest"), null);
    const vacio = await preparar(carpeta({ "pyproject.toml": PROY_UV, "poetry.lock": lock("package = []\n") }));
    assert.deepEqual([vacio.imagen, vacio.construida], [IMAGENES_BASE.python, false]);
  });

  test("la versión de Python que se compara es la de la imagen base", () => {
    assert.ok(IMAGENES_BASE.python.startsWith(`python:${PYTHON.join(".")}-`));
    for (const si of [">=3.10", "^3.10", ">=3.9,<4.0", "~3.12", "~=3.10", "==3.12.*", "3.12.*", "", ">=3.8,!=3.9.7", "<3.10 || >=3.12"]) assert.ok(admitePython(si), si);
    for (const no of [">=3.13", "<3.12", "~3.11", "==3.11.*", "^2.7", ">=3.9,<3.12"]) assert.ok(!admitePython(no), no);
  });
});

describe("requisito 003: preparar no ejecuta nada del proyecto de Python", () => {
  test("CA-003-01: ni la forma de construir, ni el código, ni la configuración del gestor se ejecutan o entran", async () => {
    const malo = { "setup.py": "raise SystemExit('malo')", "malo.py": "raise SystemExit(1)", "uv.toml": "index-url = 'https://u:SECRETO@malo'", "poetry.toml": "[repositories]\nx='SECRETO'", ".env": "SECRETO", "pip.conf": "SECRETO", ".python-version": "2.7" };
    for (const cual of ["uv", "poetry"]) {
      const p = PROYECTOS[cual];
      const r = await preparar(carpeta({ ...p, ...malo, "pyproject.toml": `${p["pyproject.toml"]}\n[build-system]\nrequires = []\nbuild-backend = "malo"\nbackend-path = ["."]\n` }));
      const permitidos = cual === "uv" ? ["Dockerfile", "proyecto/pyproject.toml", "proyecto/uv.lock"] : ["Dockerfile", "proyecto/requisitos.txt"];
      assert.deepEqual(Object.keys(r.contexto).sort(), permitidos, cual);
      assert.doesNotMatch(Object.values(r.contexto).join("\n"), /SECRETO/);
      // Ninguna orden construye ni instala el proyecto
      assert.doesNotMatch(r.dockerfile, /uv (?:sync|build|run)|pip install (?:\.|-e)|poetry /);
      for (const l of r.dockerfile.match(/pip install [^&]*/g) ?? []) assert.match(l, /--only-binary=:all: --require-hashes/);
    }
  });
});
