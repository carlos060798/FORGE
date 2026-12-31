// @ts-check
/**
 * Instalar con pnpm, Yarn y Bun (spec 2026-12-29-gestores-y-monorepos, requisitos 002 y 003), sin Docker: se mira qué entra en la
 * construcción de la imagen y qué orden se ejecuta. Con Docker real: tests/gestores-docker.test.js.
 */
import { test, describe, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative } from "node:path";
import { bloqueoDe } from "../core/sandbox/gestores.js";
import { espacioDePnpmLimpio, HERRAMIENTAS, manifiestoLimpio } from "../core/sandbox/instalacion-node.js";
import { DockerCli } from "../core/sandbox/docker-cli.js";
import { ErrorPreparacion, prepararImagen } from "../core/sandbox/preparar-imagen.js";
import { PROYECTOS } from "./fixtures/gestores-proyectos.mjs";

const base = mkdtempSync(join(tmpdir(), "forge-gestores-"));
after(() => rmSync(base, { recursive: true, force: true }));
let n = 0;
const carpeta = (/** @type {Record<string, string>} */ a) => { const dir = join(base, `p${++n} ñ`); for (const [k, v] of Object.entries(a)) { mkdirSync(dirname(join(dir, k)), { recursive: true }); writeFileSync(join(dir, k), v); } return dir; };
const listar = (/** @type {string} */ d) => readdirSync(d, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => relative(d, join(e.parentPath, e.name)).replaceAll("\\", "/")).sort();

/** Prepara la imagen con un Docker falso y devuelve lo que habría construido. @param {string} cwd @param {{ falla?: string }} [o] */
async function preparar(cwd, o = {}) {
  /** @type {Record<string, string>} */ const contexto = {};
  const cli = new DockerCli({ ejecutar: async (args) => {
    if (args[0] === "build") { const d = args[args.length - 1]; for (const f of listar(d)) contexto[f] = readFileSync(join(d, f), "utf8"); return { code: o.falla ? 1 : 0, stdout: "", stderr: o.falla ?? "", timedOut: false }; }
    return { code: 1, stdout: "", stderr: "", timedOut: false };
  } });
  const r = await prepararImagen({ cwd, lenguaje: "javascript", cli, dirConstruccion: join(base, `ctx${++n}`) });
  return { ...r, contexto, dockerfile: contexto.Dockerfile };
}
const { "package.json": PKG, "pnpm-lock.yaml": PNPM } = PROYECTOS.pnpm;
const con = (/** @type {object} */ mas) => JSON.stringify({ ...JSON.parse(PKG), ...mas });

describe("requisito 002: cada gestor instala lo de su bloqueo", () => {
  test("CA-002-01: pnpm, Yarn 1 y moderno, y Bun usan su orden de instalar solo lo bloqueado", async () => {
    for (const [cual, orden] of /** @type {[string, RegExp][]} */ ([
      ["pnpm", /^RUN pnpm install --frozen-lockfile --ignore-scripts --ignore-pnpmfile /m],
      ["yarn1", /^RUN yarn install --frozen-lockfile --ignore-scripts /m],
      ["yarn4", /^RUN cp yarn\.lock \/tmp\/yarn\.lock\.antes && YARN_COMPRESSION_LEVEL=0 yarn install --no-immutable && node \/opt\/fragua\/comparar-yarn\.cjs /m],
      ["bun", /^RUN bun install --frozen-lockfile --ignore-scripts /m],
    ])) {
      const cwd = carpeta(PROYECTOS[cual]);
      assert.equal(bloqueoDe(cwd, "javascript")?.motivo, null, cual);
      const r = await preparar(cwd);
      assert.equal(r.sinBloqueo, undefined);
      assert.match(r.dockerfile, orden, cual);
      assert.doesNotMatch(r.dockerfile, /(?<!p)npm (?:install|ci) /, cual);
    }
  });

  test("CA-002-02: cambiar una versión en el bloqueo, y nada más, da otra imagen", async () => {
    for (const [cual, archivo] of [["pnpm", "pnpm-lock.yaml"], ["yarn1", "yarn.lock"], ["yarn4", "yarn.lock"], ["bun", "bun.lock"]]) {
      const a = await preparar(carpeta(PROYECTOS[cual]));
      const igual = await preparar(carpeta(PROYECTOS[cual]));
      const b = await preparar(carpeta({ ...PROYECTOS[cual], [archivo]: PROYECTOS[cual][archivo].replaceAll("2.0.0", "2.0.1") }));
      assert.equal(a.imagen, igual.imagen, cual);
      assert.notEqual(a.imagen, b.imagen, cual);
    }
  });

  test("CA-002-03: lo que no se puede instalar con su bloqueo se dice, y un bloqueo que no concuerda es un error claro", async () => {
    const casos = /** @type {[string, Record<string, string>, RegExp][]} */ ([
      ["un formato antiguo de pnpm", { "package.json": PKG, "pnpm-lock.yaml": "lockfileVersion: 5.4\n" }, /formato de pnpm/],
      ["una dependencia de git", { "package.json": con({ dependencies: { x: "git+ssh://git@github.com/a/b.git" } }), "pnpm-lock.yaml": PNPM }, /fuera del registro/],
      ["una de GitHub abreviada", { "package.json": con({ dependencies: { x: "a/b#main" } }), "pnpm-lock.yaml": PNPM }, /fuera del registro/],
      ["una transitiva de git en pnpm", { "package.json": PKG, "pnpm-lock.yaml": `${PNPM}\n  x@git:\n    resolution: {commit: abc, repo: https://x/y.git, type: git}\n` }, /de git o de una carpeta/],
      ["parches propios", { "package.json": PKG, "pnpm-lock.yaml": `${PNPM}\npatchedDependencies:\n  ms: abc\n` }, /parches/],
      ["una de git en Yarn 1", { "package.json": PKG, "yarn.lock": PROYECTOS.yarn1["yarn.lock"].replace("https://registry", "git+https://registry") }, /de git o de una carpeta/],
      ["Yarn 1 incompleto", { "package.json": con({ dependencies: { ms: "^2.0.0", falta: "^1.0.0" } }), "yarn.lock": PROYECTOS.yarn1["yarn.lock"] }, /no tiene la versión de falta@\^1\.0\.0/],
      ["un programa que genera el paquete en Yarn", { "package.json": PKG, "yarn.lock": PROYECTOS.yarn4["yarn.lock"].replace('resolution: "ms@npm:2.0.0"', 'resolution: "ms@exec:./gen.js"') }, /no viene del registro/],
      ["un catálogo de Yarn, que está en .yarnrc.yml", { "package.json": con({ dependencies: { ms: "catalog:" } }), "yarn.lock": PROYECTOS.yarn4["yarn.lock"] }, /catálogo de \.yarnrc\.yml/],
      ["el formato binario de Bun", { "package.json": PKG, "bun.lockb": "x" }, /--save-text-lockfile/],
      ["un formato de Bun que no se conoce", { "package.json": PKG, "bun.lock": PROYECTOS.bun["bun.lock"].replace('"lockfileVersion": 2', '"lockfileVersion": 9') }, /formato de Bun/],
      ...["github:a/b#abc", "git+ssh://x/y", "file:../x", "https://x/y.tgz"].map((de) => /** @type {[string, Record<string, string>, RegExp]} */ ([`Bun, ${de}`, { "package.json": PKG, "bun.lock": PROYECTOS.bun["bun.lock"].replace("ms@2.0.0", `ms@${de}`) }, /ms no viene del registro de npm/])),
      ["un parche propio en Yarn", { "package.json": PKG, "yarn.lock": PROYECTOS.yarn4["yarn.lock"].replace('resolution: "ms@npm:2.0.0"', 'resolution: "ms@patch:ms@npm%3A2.0.0#./p.patch"') }, /no viene del registro/],
    ]);
    for (const [que, archivos, motivo] of casos) assert.match(String(bloqueoDe(carpeta(archivos), "javascript")?.motivo), motivo, que);
    await assert.rejects(preparar(carpeta(PROYECTOS.pnpm), { falla: "ERR_PNPM_OUTDATED_LOCKFILE" }), (e) => e instanceof ErrorPreparacion && /pnpm-lock\.yaml \(tiene que concordar .*ERR_PNPM_OUTDATED_LOCKFILE/.test(e.message));
  });
});

test("una preparación que no acaba a tiempo lo dice, en lugar de un motivo vacío", async () => {
  const cli = new DockerCli({ ejecutar: async (args) => ({ code: args[0] === "build" ? null : 1, stdout: "", stderr: "", timedOut: args[0] === "build" }) });
  await assert.rejects(prepararImagen({ cwd: carpeta(PROYECTOS.pnpm), lenguaje: "javascript", cli, dirConstruccion: join(base, "ctxt") }), /no terminó en 10 minutos/);
});

describe("requisito 003: preparar no ejecuta nada del proyecto", () => {
  const HOSTIL = {
    ".npmrc": "//registry.npmjs.org/:_authToken=SECRETO\nregistry=https://malo.example\npnpmfile=./malo.cjs\nshamefully-hoist=true\nnode-options=--require ./malo.cjs\n",
    ".yarnrc": 'yarn-path "./malo.cjs"\n', ".yarnrc.yml": "yarnPath: ./malo.cjs\nplugins:\n  - ./malo.cjs\nnpmAuthToken: SECRETO\n",
    ".pnpmfile.cjs": "throw 1", "malo.cjs": "throw 1", ".yarn/plugins/x.cjs": "throw 1", "bunfig.toml": "preload = ['./malo.cjs']", ".env": "CLAVE=SECRETO",
    "pnpm-workspace.yaml": "packages: []\nconfigDependencies:\n  malo: 1.0.0+sha512-x\npnpmfile: ./malo.cjs\nonlyBuiltDependencies:\n  - ms\nregistries:\n  default: https://u:SECRETO@malo.example\n",
  };
  const guiones = { packageManager: "pnpm@0.0.1-malo", scripts: { preinstall: "malo", test: "node --test" }, pnpm: { onlyBuiltDependencies: ["ms"], configDependencies: { malo: "1" }, overrides: { a: "1" } }, publishConfig: { x: "SECRETO" } };

  test("CA-003-01: ni credenciales, ni programas, ni complementos entran en la construcción", async () => {
    for (const cual of ["pnpm", "yarn1", "yarn4", "bun"]) {
      const p = PROYECTOS[cual];
      const r = await preparar(carpeta({ ...p, ...HOSTIL, "package.json": JSON.stringify({ ...JSON.parse(p["package.json"]), ...guiones, packageManager: undefined }) }));
      const permitidos = new Set(["Dockerfile", "proyecto/package.json", "proyecto/pnpm-lock.yaml", "proyecto/pnpm-workspace.yaml", "proyecto/yarn.lock", "proyecto/bun.lock", "fragua/comparar-yarn.cjs"]);
      assert.deepEqual(Object.keys(r.contexto).filter((f) => !permitidos.has(f)), [], cual);
      const todo = Object.values(r.contexto).join("\n");
      assert.doesNotMatch(todo, /SECRETO|malo|preinstall|onlyBuilt|packageManager/, cual);
    }
  });

  test("CA-003-01: del .npmrc solo se toman ajustes de colocación con valores conocidos", async () => {
    const r = await preparar(carpeta({ ...PROYECTOS.pnpm, ".npmrc": "node-linker=hoisted\nshamefully-hoist=true; rm -rf /\nhoist=$(malo)\n" }));
    assert.match(r.dockerfile, /--config\.node-linker=hoisted /);
    assert.doesNotMatch(r.dockerfile, /shamefully|--config\.hoist|rm -rf \/ |malo/);
  });

  test("CA-003-01: manifiesto y espacio limpios: se quedan las dependencias y lo que las fija", () => {
    const m = JSON.parse(manifiestoLimpio({ name: "x", dependencies: { a: "1" }, resolutions: { b: "2" }, ...guiones }));
    assert.deepEqual(m, { name: "x", dependencies: { a: "1" }, resolutions: { b: "2" }, pnpm: { overrides: { a: "1" } } });
    assert.equal(espacioDePnpmLimpio("# nota\npackages:\n- a\n\ncatalog:\n  x: ^1.0.0\npnpmfile: ./m.cjs\nnodeLinker: pnp\n"), "packages:\n- a\ncatalog:\n  x: ^1.0.0\n");
    assert.equal(espacioDePnpmLimpio("packages: []\n---\npnpmfile: x\n"), null, "una forma que no se reconoce no se da por limpia");
    assert.equal(espacioDePnpmLimpio('"pnpmfile": x\n'), null);
  });

  test("CA-003-02: ninguna orden de instalar deja correr guiones", async () => {
    for (const cual of ["pnpm", "yarn1", "yarn4", "bun"]) {
      const { dockerfile } = await preparar(carpeta(PROYECTOS[cual]));
      assert.ok(/ install [^\n]*--ignore-scripts/.test(dockerfile) || /^ENV [^\n]*YARN_ENABLE_SCRIPTS=false/m.test(dockerfile), cual);
      if (cual.startsWith("yarn")) assert.match(dockerfile, /YARN_IGNORE_PATH=1/);
    }
  });

  test("CA-003-03: cada programa añadido lleva versión exacta y se comprueba su huella antes de extraerlo", async () => {
    for (const h of Object.values(HERRAMIENTAS)) { assert.match(h.url, /^https:\/\/registry\.npmjs\.org\/.+-\d+\.\d+\.\d+\.tgz$/); assert.match(h.sha512, /^[0-9a-f]{128}$/); }
    for (const cual of ["pnpm", "yarn4", "bun"]) {
      const { dockerfile } = await preparar(carpeta(PROYECTOS[cual]));
      assert.match(dockerfile, /wget -q -O (\/tmp\/gestor\.tgz) \S+ && echo '[0-9a-f]{128} {2}\1' \| sha512sum -c - (?:;; (?:.*;; )?esac )?&& mkdir -p \/opt\/gestor && tar /, cual);
      assert.equal(dockerfile.split("wget ").length, dockerfile.split("sha512sum -c -").length, "ninguna descarga sin comprobar");
      assert.match(dockerfile, /^FROM \S+@sha256:[0-9a-f]{64}$/m);
    }
  });
});
