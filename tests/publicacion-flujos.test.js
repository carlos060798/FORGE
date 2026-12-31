// @ts-check
/**
 * Spec 2026-12-04-publicacion-con-procedencia, requisitos 002 y 003 (flujos y comprobaciones previas).
 * Los flujos se comprueban sobre su texto: que GitHub los ejecute y que el registro acepte la publicación solo se ve
 * subiendo la rama y publicando, que no se ha hecho. El guion de comprobaciones sí se ejecuta, con repositorios temporales.
 */
import { after, describe, test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const GUION = join(RAIZ, "scripts", "comprobar-publicacion.mjs");
const CARPETA = join(RAIZ, ".github", "workflows");
const flujos = () => readdirSync(CARPETA).filter((f) => /\.ya?ml$/.test(f)).sort();
const crudo = (/** @type {string} */ f) => readFileSync(join(CARPETA, f), "utf8").replace(/\r\n/g, "\n");
/** El texto sin las líneas de comentario. @param {string} f */
const leer = (f) => crudo(f).split("\n").filter((l) => !/^\s*#/.test(l)).join("\n");

/** Trabajos de un flujo: identificador y texto. @param {string} yaml */
function trabajos(yaml) {
  const cuerpo = yaml.slice(yaml.search(/^jobs:$/m));
  const partes = cuerpo.split(/^ {2}([A-Za-z0-9_-]+):$/m).slice(1);
  /** @type {Record<string, string>} */
  const salida = {};
  for (let i = 0; i < partes.length; i += 2) salida[partes[i]] = partes[i + 1];
  return salida;
}

/** Bloque `permissions` con la sangría dada. @param {string} texto @param {number} sangria */
function permisos(texto, sangria) {
  const m = new RegExp(`^ {${sangria}}permissions:\\n((?: {${sangria + 2}}.*\\n)+)`, "m").exec(texto + "\n");
  return m ? Object.fromEntries(m[1].trim().split("\n").map((l) => l.split("#")[0].split(":").map((x) => x.trim()))) : null;
}

describe("CA-002-01 y CA-002-02: piezas fijadas y permisos mínimos", () => {
  test("CA-002-01: toda acción externa va fijada por confirmación completa, con la versión al lado", () => {
    let vistas = 0;
    for (const f of flujos()) {
      for (const l of crudo(f).split("\n")) {
        const m = /^\s*(?:- )?uses:\s*(\S+)(.*)$/.exec(l);
        if (!m || m[1].startsWith("./")) continue;
        vistas++;
        assert.match(m[1], /^[\w.-]+\/[\w./-]+@[0-9a-f]{40}$/, `${f}: ${l.trim()}`);
        assert.match(m[2], /^\s+# v\d+(\.\d+){0,2}\s*$/, `${f}: falta la versión en ${l.trim()}`);
      }
    }
    assert.ok(vistas > 20, `solo ${vistas} acciones`);
  });

  test("CA-002-01: una misma acción y versión no aparece con dos confirmaciones distintas", () => {
    /** @type {Map<string, Set<string>>} */
    const vistas = new Map();
    for (const f of flujos()) {
      for (const m of crudo(f).matchAll(/uses:\s*([\w.-]+\/[\w.-]+)(?:\/[\w./-]+)?@([0-9a-f]{40}) # (v[\d.]+)/g)) {
        const clave = `${m[1]} ${m[3]}`;
        vistas.set(clave, (vistas.get(clave) ?? new Set()).add(m[2]));
      }
    }
    assert.deepEqual([...vistas].filter(([, s]) => s.size > 1).map(([k]) => k), []);
  });

  test("CA-002-02: cada flujo parte de solo lectura y la escritura es de trabajos concretos", () => {
    const admitidos = { "docs.yml/deploy": ["id-token", "pages"], "publicar.yml/publicar": ["id-token"], "codeql.yml/analizar": ["security-events"], "revision-ia.yml/publicar": ["pull-requests"] };
    for (const f of flujos()) {
      const y = leer(f);
      assert.deepEqual(permisos(y, 0), { contents: "read" }, `${f}: permisos del flujo`);
      for (const [id, texto] of Object.entries(trabajos(y))) {
        const escribe = Object.entries(permisos(texto, 4) ?? {}).filter(([, v]) => v === "write").map(([k]) => k).sort();
        assert.deepEqual(escribe, /** @type {Record<string, string[]>} */ (admitidos)[`${f}/${id}`] ?? [], `${f}/${id}`);
      }
      assert.doesNotMatch(y, /write-all|pull_request_target/, f);
    }
  });

  test("CA-002-02: ninguna copia del repositorio deja la credencial guardada", () => {
    for (const f of flujos()) {
      for (const paso of leer(f).split(/^ {6}- /m)) {
        if (/uses: actions\/checkout@/.test(paso)) assert.match(paso, /persist-credentials: false/, f);
      }
    }
  });
});

describe("CA-002-03: análisis y actualizaciones", () => {
  test("CA-002-03: análisis de código periódico y en solicitudes hacia la línea principal", () => {
    const y = leer("codeql.yml");
    assert.match(y, /^ {2}schedule:$/m);
    assert.match(y, /^ {2}pull_request:\n {4}branches: \[main\]$/m);
    assert.match(y, /github\/codeql-action\/init@/);
    assert.match(y, /github\/codeql-action\/analyze@/);
    assert.match(y, /javascript-typescript/);
  });

  test("CA-002-03: las dependencias nuevas con fallos de gravedad media o mayor se rechazan", () => {
    const y = leer("revision-dependencias.yml");
    assert.match(y, /^ {2}pull_request:/m);
    assert.match(y, /actions\/dependency-review-action@/);
    assert.match(y, /fail-on-severity: moderate/);
    assert.doesNotMatch(y, /warn-only/);
  });

  test("CA-002-03: las actualizaciones de las piezas de los flujos y del paquete se proponen solas", () => {
    const d = readFileSync(join(RAIZ, ".github", "dependabot.yml"), "utf8");
    for (const e of ["github-actions", "npm"]) assert.match(d, new RegExp(`package-ecosystem: ${e}\\b`));
  });
});

describe("CA-003-01 a CA-003-04: el flujo de publicación", () => {
  test("CA-003-01: solo a mano; el trabajo que publica espera al entorno protegido y no ejecuta el proyecto", () => {
    const y = leer("publicar.yml");
    const disparos = /^on:\n((?: {2}.*\n|\n)+)/m.exec(y)?.[1] ?? "";
    assert.deepEqual([...disparos.matchAll(/^ {2}([a-z_]+):/gm)].map((m) => m[1]), ["workflow_dispatch"]);
    const t = trabajos(y);
    assert.deepEqual(Object.keys(t), ["comprobar", "publicar", "firmas"]);
    assert.match(t.publicar, /^ {4}needs: comprobar$/m);
    assert.match(t.publicar, /^ {4}environment: npm-publish$/m);
    assert.doesNotMatch(t.publicar, /actions\/checkout@|npm ci\b|npm install\b|npm i\b|npm test|\bnode scripts\//);
    assert.doesNotMatch(t.comprobar, /id-token/);
  });

  test("CA-003-02: antes de publicar, etiqueta y versión, árbol limpio y pruebas", () => {
    const c = trabajos(leer("publicar.yml")).comprobar;
    for (const orden of [/node scripts\/comprobar-publicacion\.mjs --referencia "\$GITHUB_REF" --etiqueta "\$ETIQUETA"/, /npm test\b/,
      /npm run typecheck\b/, /npm run typecheck:estricto\b/, /npm run estilo\b/, /npm audit --audit-level=moderate/,
      /generar-skills\.mjs --verificar/, /generar-anfitriones\.mjs --verificar/]) assert.match(c, orden);
    const pruebas = c.search(/npm test\b/);
    assert.ok(c.lastIndexOf("comprobar-publicacion.mjs") > pruebas, "el árbol se vuelve a mirar después de las pruebas");
  });

  test("CA-003-04: origen firmado, sin credencial guardada, con sumas y lista de componentes", () => {
    const y = leer("publicar.yml");
    assert.doesNotMatch(y, /secrets\.|NODE_AUTH_TOKEN|NPM_TOKEN/);
    const t = trabajos(y);
    assert.match(t.comprobar, /version-verificable\.mjs preparar/);
    assert.match(t.comprobar, /npm sbom --sbom-format cyclonedx/);
    assert.match(t.publicar, /id-token: write/);
    assert.match(t.publicar, /sha256sum -c SUMAS\.sha256/);
    assert.match(t.publicar, /npm publish "\.\/\$paquete" --access public --tag "\$ETIQUETA" --provenance --ignore-scripts/);
  });

  test("S11: después de publicar se comprueban las firmas y la procedencia, sin identidad para publicar", () => {
    const f = trabajos(leer("publicar.yml")).firmas;
    assert.match(f, /^ {4}needs: publicar$/m);
    assert.doesNotMatch(f, /id-token|environment:|actions\/checkout@|npm publish/);
    assert.match(f, /npm install [^\n]*--ignore-scripts[^\n]*"fragua@\$\{GITHUB_REF_NAME#v\}"/);
    assert.ok(f.indexOf("npm audit signatures") > f.indexOf("npm install "), "las firmas se miran sobre lo instalado");
  });

  test("CA-003-01: ninguna orden pega una entrada del lanzamiento dentro del texto que ejecuta", () => {
    const y = leer("publicar.yml");
    for (const bloque of y.matchAll(/^( +)(?:- )?run: (\|\n(?:\1 +.*\n|\n)+|.*)/gm)) assert.doesNotMatch(bloque[2], /\$\{\{/, bloque[2]);
  });
});

const temporales = /** @type {string[]} */ ([]);
after(() => { for (const d of temporales) rmSync(d, { recursive: true, force: true }); });

function entorno() {
  const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !k.startsWith("GIT_")));
  return { ...env, GIT_AUTHOR_NAME: "Prueba", GIT_AUTHOR_EMAIL: "prueba@ejemplo.test", GIT_COMMITTER_NAME: "Prueba", GIT_COMMITTER_EMAIL: "prueba@ejemplo.test" };
}

/** @param {string} version @param {string} [delPlugin] */
function repositorio(version, delPlugin = version) {
  const raiz = mkdtempSync(join(tmpdir(), "fragua-publicar-"));
  temporales.push(raiz);
  mkdirSync(join(raiz, ".claude-plugin"));
  writeFileSync(join(raiz, "package.json"), JSON.stringify({ name: "x", version }));
  writeFileSync(join(raiz, ".claude-plugin", "plugin.json"), JSON.stringify({ name: "x", version: delPlugin }));
  const git = (/** @type {string[]} */ ...a) => assert.equal(spawnSync("git", a, { cwd: raiz, env: entorno() }).status, 0, a.join(" "));
  git("init", "-q");
  git("add", "-A");
  git("commit", "-qm", "uno");
  return raiz;
}

/** @param {string} raiz @param {string} referencia @param {string} etiqueta */
const comprobar = (raiz, referencia, etiqueta) => spawnSync(process.execPath, [GUION, "--raiz", raiz, "--referencia", referencia, "--etiqueta", etiqueta], { encoding: "utf8", env: entorno(), timeout: 60_000 });

describe("CA-003-02 y CA-003-03: el guion de comprobaciones previas", () => {
  test("CA-003-02: con la etiqueta de la versión declarada y el árbol limpio, sale con 0", () => {
    const r = comprobar(repositorio("1.0.0-beta.1"), "refs/tags/v1.0.0-beta.1", "beta");
    assert.equal(r.status, 0, r.stdout + r.stderr);
  });

  test("CA-003-02: una rama, otra versión o manifiestos que no coinciden lo detienen", () => {
    const raiz = repositorio("1.0.0-beta.1");
    for (const ref of ["refs/heads/main", "refs/tags/v1.0.0", "refs/tags/1.0.0-beta.1", ""]) {
      const r = comprobar(raiz, ref, "beta");
      assert.equal(r.status, 1, `${ref}: ${r.stdout}${r.stderr}`);
      assert.match(r.stderr, /v1\.0\.0-beta\.1/);
    }
    const distinto = comprobar(repositorio("1.0.0-beta.1", "1.0.0-beta.2"), "refs/tags/v1.0.0-beta.1", "beta");
    assert.equal(distinto.status, 1);
    assert.match(distinto.stderr, /plugin\.json/);
  });

  test("CA-003-02: un cambio sin confirmar o un archivo nuevo lo detienen, y se nombra", () => {
    const raiz = repositorio("1.0.0");
    writeFileSync(join(raiz, "sobra.txt"), "x\n");
    const r = comprobar(raiz, "refs/tags/v1.0.0", "latest");
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.match(r.stderr, /sobra\.txt/);
  });

  test("CA-003-02: sin repositorio no se da por limpio", () => {
    const raiz = mkdtempSync(join(tmpdir(), "fragua-publicar-suelto-"));
    temporales.push(raiz);
    writeFileSync(join(raiz, "package.json"), JSON.stringify({ name: "x", version: "1.0.0" }));
    const r = spawnSync(process.execPath, [GUION, "--raiz", raiz, "--referencia", "refs/tags/v1.0.0", "--etiqueta", "latest"], { encoding: "utf8", env: { ...entorno(), GIT_CEILING_DIRECTORIES: dirname(raiz) }, timeout: 60_000 });
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.match(r.stderr, /árbol/);
  });

  test("CA-003-03: preliminar solo como beta y estable solo como latest", () => {
    const beta = repositorio("1.0.0-beta.1");
    const estable = repositorio("1.0.0");
    assert.equal(comprobar(beta, "refs/tags/v1.0.0-beta.1", "latest").status, 1);
    assert.equal(comprobar(estable, "refs/tags/v1.0.0", "beta").status, 1);
    assert.equal(comprobar(estable, "refs/tags/v1.0.0", "otra").status, 1);
    assert.equal(spawnSync(process.execPath, [GUION], { encoding: "utf8", timeout: 60_000 }).status, 2);
  });
});
