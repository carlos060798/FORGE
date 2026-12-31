// @ts-check
/** Spec 2026-12-29-volver-y-publicar, RF-005 y RF-006: `fragua preparar-publicacion`. */
import "./helpers-sin-residuos.js";
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, statSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

process.env.FRAGUA_HOME = mkdtempSync(join(tmpdir(), "estado-"));
const { cmdPrepararPublicacion } = await import("../cli/comandos/preparar-publicacion.js");
const { SERVICIOS } = await import("../core/publicacion/servicios.js");
const CLI = resolve(dirname(fileURLToPath(import.meta.url)), "..", "cli", "index.js");
const CLAVE = ["sk", "ant", "api03", ["Zx8Qw3Er", "5Ty7Ui9O", "p1As2Df4", "Gh6Jk8Lz", "0Xc2Vb4N", "m6Qw8Er"].join("")].join("-"); // inventada, y partida para que el detector de secretos no la tome por una de verdad
const pagina = (cuerpo = "<p>hola</p>") => `<!doctype html><html lang="es"><head><meta name="viewport" content="width=device-width"><title>Hola</title></head><body>${cuerpo}</body></html>\n`;

/** @param {Record<string, string>} archivos */
function proyecto(archivos) {
  const d = join(mkdtempSync(join(tmpdir(), "publicar ñ-")), "mi web");
  for (const [r, c] of Object.entries(archivos)) { mkdirSync(dirname(join(d, r)), { recursive: true }); writeFileSync(join(d, r), c); }
  return d;
}
const lista = (/** @type {string} */ d) => readdirSync(d, { recursive: true }).map((f) => String(f).replaceAll("\\", "/")).filter((f) => statSync(join(d, f)).isFile()).sort();
/** @param {string} d @param {string[]} argv */
function preparar(d, ...argv) {
  /** @type {string[]} */ const sal = [];
  const codigo = cmdPrepararPublicacion(argv, { cwd: d, escribir: (t) => sal.push(t) });
  return { codigo, texto: sal.join("\n"), destino: `${d}-para-publicar` };
}
const soloEl = (/** @type {string} */ d) => assert.deepEqual(readdirSync(dirname(d)), [basename(d)], "no queda ninguna carpeta, tampoco la de montaje");

const INTERNOS = {
  ".sdd/x.md": "x", ".claude/settings.json": "{}", ".codex/c.toml": "", "AGENTS.md": "a", "CLAUDE.md": "c", "docs/CLAUDE.md": "c", ".mcp.json": "{}", ".git/config": "", ".env": `K=${CLAVE}`, ".env.local": "A=1",
  ".gitignore": "", "node_modules/a/i.js": "x", "datos.sqlite": "x",
};

describe("página", () => {
  test("carpeta limpia fuera del código, y pasos de dos servicios con su enlace", () => {
    const d = proyecto({ ...INTERNOS, "index.html": pagina('<a href="/otra.html">o</a><img src="img/a.png" alt="a">'), "otra.html": pagina(), "img/a.png": "x", ".well-known/security.txt": "x" });
    const r = preparar(d);
    assert.equal(r.codigo, 0, r.texto);
    assert.deepEqual(lista(r.destino), [".well-known/security.txt", "img/a.png", "index.html", "otra.html"]);
    assert.match(r.texto, /No se ha publicado nada/);
    assert.match(r.texto, /docs\.netlify\.com/);
    assert.match(r.texto, /developers\.cloudflare\.com/);
    assert.match(r.texto, /claves de \.env no van/);
    assert.ok(!r.texto.includes(CLAVE));
  });

  test("con una clave o un error se niega, dice dónde y no deja carpeta", () => {
    const d = proyecto({ "index.html": pagina('<a href="falta.html">x</a>'), "js/app.js": `// uno\nconst clave = "${CLAVE}";\n`, "certs/servidor.pem": "x" });
    const r = preparar(d);
    assert.equal(r.codigo, 1);
    assert.match(r.texto, /js\/app\.js, línea 2: parece haber una clave/);
    assert.match(r.texto, /certs\/servidor\.pem: por su nombre/);
    assert.match(r.texto, /index\.html, línea 1: .*no existe/);
    assert.ok(!r.texto.includes(CLAVE));
    soloEl(d);
  });

  test("no pisa una carpeta ajena; la suya sin tocar, sí", () => {
    const d = proyecto({ "index.html": pagina("<p>1</p>") });
    const destino = `${d}-para-publicar`;
    mkdirSync(destino); writeFileSync(join(destino, "mio.txt"), "importante");
    assert.equal(preparar(d).codigo, 1);
    assert.deepEqual(lista(destino), ["mio.txt"]);
    const otra = join(dirname(d), "salida");
    assert.equal(preparar(d, "--destino", otra).codigo, 0);
    writeFileSync(join(d, "index.html"), pagina("<p>2</p>"));
    assert.equal(preparar(d, "--destino", otra).codigo, 0, "la que preparó Fragua y sigue igual se sustituye");
    assert.match(readFileSync(join(otra, "index.html"), "utf8"), /<p>2/);
    writeFileSync(join(otra, "nota.txt"), "mía");
    const r = preparar(d, "--destino", otra);
    assert.equal(r.codigo, 1);
    assert.match(r.texto, /no se toca/);
    assert.ok(existsSync(join(otra, "nota.txt")));
  });

  test("el destino no puede estar dentro del proyecto, contenerlo ni llegar por un enlace", () => {
    const d = proyecto({ "index.html": pagina() });
    symlinkSync(d, join(dirname(d), "atajo"), "junction");
    for (const x of [join(d, "pub"), d, dirname(d), join(dirname(d), "atajo", "pub"), join(dirname(d), "atajo")]) assert.equal(preparar(d, "--destino", x).codigo, 1, x);
    assert.deepEqual(lista(d), ["index.html"]);
  });
});

describe("programa", () => {
  const PROGRAMA = { "package.json": '{"scripts":{"start":"node s.js"}}', "s.js": "console.log(1)\n", ".gitignore": "x\n", ".env": "A=1" };
  test("copia el código y da servicios que lo arrancan", () => {
    const d = proyecto(PROGRAMA);
    const r = preparar(d);
    assert.equal(r.codigo, 0, r.texto);
    assert.deepEqual(lista(r.destino), [".gitignore", "package.json", "s.js"]);
    assert.match(r.texto, /docs\.railway\.com/);
    assert.match(r.texto, /render\.com\/docs/);
    assert.match(preparar(d, "--servicio", "netlify").texto, /son para una página ya terminada/);
  });

  test("un valor inseguro que ya detecta la revisión sin modelo lo detiene", () => {
    const r = preparar(proyecto({ ...PROGRAMA, "s.js": "eval(entrada)\n" }));
    assert.equal(r.codigo, 1);
    assert.match(r.texto, /s\.js, línea 1: Se evalúa texto/);
  });

  test("la página construida se prepara dando su carpeta, aunque Git la ignore y use rutas desde la raíz", () => {
    const d = proyecto({ "package.json": '{"scripts":{"build":"vite build"}}', "index.html": pagina(), ".gitignore": "dist\n", "dist/index.html": pagina('<script src="/assets/a.js"></script>'), "dist/assets/a.js": "1" });
    spawnSync("git", ["init", "-q"], { cwd: d });
    assert.match(preparar(d, "--destino", join(dirname(d), "todo")).texto, /fragua preparar-publicacion dist/);
    const r = preparar(d, "dist");
    assert.equal(r.codigo, 0, r.texto);
    assert.deepEqual(lista(r.destino), ["assets/a.js", "index.html"]);
  });
});

test("sin nada que publicar, servicio desconocido u opción mal escrita: 1 y ninguna carpeta", () => {
  const d = proyecto({ "nota.txt": "x" });
  assert.match(preparar(d).texto, /No encuentro qué publicar/);
  for (const a of [["--servicio", "otro"], ["--x"], ["a", "b"], ["no-existe"], ["--destino"]]) assert.equal(preparar(d, ...a).codigo, 1, a.join(" "));
  soloEl(d);
});

test("cada servicio tiene enlace oficial, fecha y pasos; hay dos por tipo", () => {
  for (const s of Object.values(SERVICIOS)) { assert.match(s.enlace, /^https:\/\//); assert.match(s.comprobado, /^\d{4}-\d\d-\d\d$/); assert.ok(s.pasos.length >= 3); }
  for (const t of ["pagina", "programa"]) assert.ok(Object.values(SERVICIOS).filter((s) => s.para === t).length >= 2);
});

test("por terminal: sale con 0 y deja la carpeta", () => {
  const d = proyecto({ "index.html": pagina() });
  const r = spawnSync(process.execPath, [CLI, "preparar-publicacion", "--servicio", "netlify"], { cwd: d, encoding: "utf8" });
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.doesNotMatch(r.stdout, /Cloudflare/);
  assert.deepEqual(lista(`${d}-para-publicar`), ["index.html"]);
});
