// @ts-check
/**
 * Spec 2026-12-06-agnosticismo-y-contexto-medible: CA-008-01
 * Búsqueda de secretos en la historia, revisión de solicitudes de cambio con un modelo y borrador para GitLab.
 * Los flujos se comprueban sobre su texto; sus guiones en JavaScript se ejecutan contra una API falsa local.
 * Que GitHub y GitLab los ejecuten solo se ve subiéndolos, y gitleaks y el modelo no se ejecutan aquí.
 */
import { after, describe, test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const base = realpathSync(mkdtempSync(join(tmpdir(), "fragua-pipeline-test-")));
after(() => rmSync(base, { recursive: true, force: true }));
let n = 0;

const crudo = (/** @type {string} */ r) => (existsSync(join(RAIZ, r)) ? readFileSync(join(RAIZ, r), "utf8").replace(/\r\n/g, "\n") : "");
const sinComentarios = (/** @type {string} */ t) => t.split("\n").filter((l) => !/^\s*#/.test(l)).join("\n");

const SECRETOS = ".github/workflows/secretos.yml";
const REVISION = ".github/workflows/revision-ia.yml";

/** @param {string} yaml */
function trabajos(yaml) {
  const partes = yaml.slice(yaml.search(/^jobs:$/m)).split(/^ {2}([A-Za-z0-9_-]+):$/m).slice(1);
  /** @type {Record<string, string>} */
  const salida = {};
  for (let i = 0; i < partes.length; i += 2) salida[partes[i]] = partes[i + 1];
  return salida;
}

/** @param {string} texto @param {number} sangria */
function permisos(texto, sangria) {
  const m = new RegExp(`^ {${sangria}}permissions:\\n((?: {${sangria + 2}}.*\\n)+)`, "m").exec(texto + "\n");
  return m ? Object.fromEntries(m[1].trim().split("\n").map((l) => l.split("#")[0].split(":").map((x) => x.trim()))) : null;
}

/** Bloques `run:` de un flujo, sin la sangría. @param {string} yaml */
function ordenes(yaml) {
  const lineas = yaml.split("\n");
  const salida = [];
  for (let i = 0; i < lineas.length; i++) {
    const m = /^(\s*)(?:- )?run:\s*(.*)$/.exec(lineas[i]);
    if (!m) continue;
    if (m[2] !== "|") { salida.push(m[2]); continue; }
    const sangria = m[1].length;
    const bloque = [];
    for (i++; i < lineas.length && (lineas[i].trim() === "" || (/^\s*/.exec(lineas[i])?.[0].length ?? 0) > sangria); i++) bloque.push(lineas[i].slice(sangria + 2));
    i--;
    salida.push(bloque.join("\n"));
  }
  return salida;
}

describe("búsqueda de secretos en la historia", () => {
  const y = sinComentarios(crudo(SECRETOS));

  test("CA-008-01: se ejecuta al subir y en cada solicitud de cambio, sobre toda la historia, solo leyendo", () => {
    assert.ok(y, `falta ${SECRETOS}`);
    for (const disparo of ["push", "pull_request", "workflow_dispatch"]) assert.match(y, new RegExp(`^ {2}${disparo}:`, "m"), disparo);
    assert.doesNotMatch(y, /^ {4}(branches|paths|paths-ignore|branches-ignore):/m, "ninguna rama queda fuera");
    assert.deepEqual(permisos(y, 0), { contents: "read" });
    assert.doesNotMatch(y, /:\s*write\b|write-all|pull_request_target/);
    assert.match(y, /fetch-depth: 0\b/);
    assert.match(y, /persist-credentials: false/);
    assert.doesNotMatch(y, /secrets\.|GITLEAKS_LICENSE|gitleaks-action/, "sin claves ni licencias");
    assert.doesNotMatch(y, /continue-on-error|\|\| true/);
  });

  test("CA-008-01: el programa tiene versión y suma fijas, y la suma se comprueba antes de abrirlo", () => {
    assert.match(y, /GITLEAKS_VERSION: "?\d+\.\d+\.\d+"?$/m);
    assert.match(y, /GITLEAKS_SHA256: "?[0-9a-f]{64}"?$/m);
    const o = ordenes(y).join("\n");
    const suma = o.indexOf("sha256sum --check");
    assert.ok(suma > 0, "no comprueba la suma");
    assert.ok(o.indexOf("tar -x") > suma, "se abre antes de comprobarla");
    assert.match(o, /set -euo pipefail/);
    assert.match(o, /gitleaks"? git\b[^\n]*--config \.gitleaks\.toml/);
    assert.match(o, /--redact/, "un secreto hallado no debe salir en el registro");
    assert.match(o, /--all\b/);
    for (const orden of ordenes(y)) assert.doesNotMatch(orden, /\$\{\{/, orden);
  });
});

describe("excepciones de la búsqueda de secretos", () => {
  const toml = sinComentarios(crudo(".gitleaks.toml"));
  const bloques = toml.split(/^\[\[allowlists\]\]$/m).slice(1);
  const lista = (/** @type {string} */ bloque, /** @type {string} */ clave) => {
    const m = new RegExp(`^${clave} = \\[([\\s\\S]*?)^\\]`, "m").exec(bloque);
    return m ? [...m[1].matchAll(/'''([\s\S]*?)'''/g)].map((x) => x[1]) : [];
  };

  test("CA-008-01: parten de las reglas completas y cada una exige a la vez lugar y valor", () => {
    assert.ok(toml, "falta .gitleaks.toml");
    assert.match(toml, /^\[extend\]\nuseDefault = true$/m);
    assert.doesNotMatch(toml, /disabledRules|^commits\b|^stopwords\b|^\[allowlist\]$/m);
    assert.ok(bloques.length >= 1);
    for (const b of bloques) {
      assert.match(b, /^condition = "AND"$/m);
      const rutas = lista(b, "paths");
      const valores = lista(b, "regexes");
      assert.ok(rutas.length && valores.length, b.slice(0, 200));
      for (const r of rutas) assert.match(r, /^\^(tests\/|mcp-figma\/README|skills\/vercel-deploy\/|\\\.sdd\/especificaciones\/2026-10-09-)/, r);
      for (const v of valores) assert.ok(v.startsWith("^"), `sin anclar: ${v}`);
    }
  });

  test("CA-008-01: un secreto nuevo, aunque esté en las pruebas, no queda exceptuado", () => {
    const todos = bloques.flatMap((b) => lista(b, "regexes")).map((v) => new RegExp(v));
    const cabecera = ["-----BEGIN", "RSA", "PRIVATE", "KEY-----"].join(" ");
    for (const nuevo of [
      "AKIA" + "Q7RZ2MPLX9TNB4WK",
      "ghp_" + "9fKq2LmZ7Rt4Xv8Bn1Pc6Ws3Yd5Hj0GaEuTo",
      "sk_live_" + "9fKq2LmZ7Rt4Xv8Bn1Pc6Ws3",
      `${cabecera}\\nMIIEowIBAAKCAQEA7vQ2m9fKq2LmZ7Rt4Xv8Bn1Pc6Ws3Yd5Hj0GaEuTo`,
      "q9Lm3Xv7Rt2Bn8Pc4Ws6",
    ]) assert.deepEqual(todos.filter((r) => r.test(nuevo)).map(String), [], nuevo.slice(0, 12));
  });
});

/** API falsa de GitHub. @param {(ruta: string) => { estado?: number, cuerpo: any }} responder */
async function api(responder) {
  /** @type {Array<{ metodo: string, ruta: string, cuerpo: string, autorizacion: string, acepta: string }>} */
  const pedidas = [];
  const servidor = createServer((req, res) => {
    let cuerpo = "";
    req.on("data", (d) => { cuerpo += d; });
    req.on("end", () => {
      pedidas.push({ metodo: String(req.method), ruta: String(req.url), cuerpo, autorizacion: String(req.headers.authorization), acepta: String(req.headers.accept) });
      const r = responder(String(req.url));
      res.writeHead(r.estado ?? 200, { "content-type": "application/json", connection: "close" });
      res.end(typeof r.cuerpo === "string" ? r.cuerpo : JSON.stringify(r.cuerpo));
    });
  });
  await new Promise((ok) => servidor.listen(0, "127.0.0.1", () => ok(undefined)));
  const direccion = /** @type {import("node:net").AddressInfo} */ (servidor.address());
  return { url: `http://127.0.0.1:${direccion.port}`, pedidas, cerrar: () => new Promise((ok) => servidor.close(ok)) };
}

/** El guion en JavaScript del paso con ese nombre. @param {string} trabajo @param {string} nombre */
function guionDe(trabajo, nombre) {
  const paso = trabajos(sinComentariosYaml)[trabajo]?.split(/^ {6}- /m).find((p) => p.startsWith(`name: ${nombre}\n`));
  assert.ok(paso, `falta el paso «${nombre}» en ${trabajo}`);
  assert.match(paso, /^ {8}shell: node \{0\}$/m);
  const o = ordenes(paso);
  assert.equal(o.length, 1);
  return o[0];
}
const sinComentariosYaml = sinComentarios(crudo(REVISION));

/** Ejecuta un guion del flujo como lo haría el ejecutor. @param {string} guion @param {Record<string, string>} env */
async function ejecutar(guion, env) {
  const dir = join(base, `g${++n}`);
  mkdirSync(dir);
  writeFileSync(join(dir, "guion.cjs"), guion, "utf8");
  const salidas = join(dir, "salidas.txt");
  writeFileSync(salidas, "");
  const hijo = spawn(process.execPath, [join(dir, "guion.cjs")], { cwd: dir, env: { ...process.env, GITHUB_OUTPUT: salidas, ...env }, timeout: 60_000 });
  let registro = "";
  hijo.stdout.on("data", (d) => { registro += d; });
  hijo.stderr.on("data", (d) => { registro += d; });
  const codigo = await new Promise((ok) => hijo.on("close", ok));
  return { codigo, registro, dir, salidas: readFileSync(salidas, "utf8") };
}

const REPO = "dueno/proyecto";
const BASE = "a".repeat(40);
const CABEZA = "b".repeat(40);
const solicitud = (/** @type {Record<string, any>} */ cambios = {}) => ({ state: "open", base: { sha: BASE, repo: { full_name: REPO } }, head: { sha: CABEZA, repo: { full_name: REPO } }, ...cambios });

/** @param {{ permiso?: string, pr?: any, estado?: number }} [o] */
const github = (o = {}) => api((ruta) => (o.estado
  ? { estado: o.estado, cuerpo: { message: "no" } }
  : ruta.includes("/collaborators/") ? { cuerpo: { permission: o.permiso ?? "write" } } : { cuerpo: o.pr ?? solicitud() }));

const entornoDePuerta = (/** @type {string} */ url) => ({ API: url, REPO, NUMERO: "7", AUTOR: "persona", HAY_CLAVE: "true", TESTIGO: "testigo-falso" });

describe("revisión con un modelo: quién la puede pedir", () => {
  const y = sinComentariosYaml;
  const puerta = () => guionDe("puerta", "Decidir si se revisa");

  test("solo se dispara con un comentario o con una etiqueta, y la condición exige @claude o «revisar» sin copias ajenas", () => {
    assert.ok(y, `falta ${REVISION}`);
    const disparos = /^on:\n((?: {2}.*\n|\n)+)/m.exec(y)?.[1] ?? "";
    assert.deepEqual([...disparos.matchAll(/^ {2}([a-z_]+):/gm)].map((m) => m[1]), ["issue_comment", "pull_request"]);
    assert.match(disparos, /issue_comment:\n {4}types: \[created\]/);
    assert.match(disparos, /pull_request:\n {4}types: \[labeled\]/);
    const condicion = trabajos(y).puerta;
    assert.match(condicion, /github\.event\.issue\.pull_request/);
    assert.match(condicion, /contains\(github\.event\.comment\.body, '@claude'\)/);
    assert.match(condicion, /github\.event\.label\.name == 'revisar'/);
    assert.match(condicion, /github\.event\.pull_request\.head\.repo\.full_name == github\.repository/);
  });

  test("con permiso de escritura y rama del propio repositorio, se revisa con las confirmaciones fijadas", async () => {
    for (const permiso of ["write", "admin"]) {
      const g = await github({ permiso });
      const r = await ejecutar(puerta(), entornoDePuerta(g.url));
      await g.cerrar();
      assert.equal(r.codigo, 0, r.registro);
      assert.match(r.salidas, /^seguir=si$/m);
      assert.match(r.salidas, new RegExp(`^base=${BASE}$`, "m"));
      assert.match(r.salidas, new RegExp(`^cabeza=${CABEZA}$`, "m"));
      assert.match(r.salidas, /^numero=7$/m);
      assert.deepEqual(g.pedidas.map((p) => p.ruta), [`/repos/${REPO}/collaborators/persona/permission`, `/repos/${REPO}/pulls/7`]);
      assert.equal(g.pedidas[0].autorizacion, "Bearer testigo-falso");
    }
  });

  test("sin permiso de escritura, desde una copia ajena, cerrada o pedida por un programa: se salta sin fallar", async () => {
    for (const [nombre, o, extra] of /** @type {Array<[string, any, Record<string, string>]>} */ ([
      ["solo lectura", { permiso: "read" }, {}],
      ["ninguno", { permiso: "none" }, {}],
      ["copia ajena", { pr: solicitud({ head: { sha: CABEZA, repo: { full_name: "otro/proyecto" } } }) }, {}],
      ["copia borrada", { pr: solicitud({ head: { sha: CABEZA, repo: null } }) }, {}],
      ["cerrada", { pr: solicitud({ state: "closed" }) }, {}],
      ["programa", {}, { AUTOR: "algo[bot]" }],
      ["número raro", {}, { NUMERO: "7/../1" }],
    ])) {
      const g = await github(o);
      const r = await ejecutar(puerta(), { ...entornoDePuerta(g.url), ...extra });
      await g.cerrar();
      assert.equal(r.codigo, 0, `${nombre}: ${r.registro}`);
      assert.match(r.salidas, /^seguir=no$/m, nombre);
      assert.doesNotMatch(r.salidas, /^seguir=si$/m, nombre);
      assert.match(r.registro, /No se revisa/, nombre);
    }
  });

  test("sin el secreto se salta sin fallar, avisando, y sin preguntar nada", async () => {
    const g = await github();
    const r = await ejecutar(puerta(), { ...entornoDePuerta(g.url), HAY_CLAVE: "false" });
    await g.cerrar();
    assert.equal(r.codigo, 0, r.registro);
    assert.match(r.salidas, /^seguir=no$/m);
    assert.match(r.registro, /::warning::.*ANTHROPIC_API_KEY/);
    assert.equal(g.pedidas.length, 0);
  });

  test("si no se puede comprobar, falla y no se revisa", async () => {
    const g = await github({ estado: 500 });
    const r = await ejecutar(puerta(), entornoDePuerta(g.url));
    await g.cerrar();
    assert.notEqual(r.codigo, 0);
    assert.doesNotMatch(r.salidas, /seguir=si/);
  });
});

describe("revisión con un modelo: qué puede hacer", () => {
  const y = sinComentariosYaml;

  test("parte de solo lectura; el modelo no tiene permiso de escribir y quien publica no tiene la clave", () => {
    assert.deepEqual(permisos(y, 0), { contents: "read" });
    const t = trabajos(y);
    assert.deepEqual(Object.keys(t), ["puerta", "revisar", "publicar"]);
    const escribe = (/** @type {string} */ id) => Object.entries(permisos(t[id], 4) ?? {}).filter(([, v]) => v === "write").map(([k]) => k);
    assert.deepEqual(escribe("puerta"), []);
    assert.deepEqual(escribe("revisar"), []);
    assert.deepEqual(escribe("publicar"), ["pull-requests"]);
    assert.doesNotMatch(y, /id-token|pull_request_target|secrets: inherit|allowed_non_write_users|allowed_bots|allow_fork_prs/);
    assert.doesNotMatch(t.publicar, /secrets\.|claude-code-action|actions\/checkout/);
    // A la puerta solo llega si el secreto existe, nunca su valor
    assert.deepEqual([...y.matchAll(/^.*secrets\..*$/gm)].map((m) => m[0].trim()), [
      "HAY_CLAVE: ${{ secrets.ANTHROPIC_API_KEY != '' }}",
      "anthropic_api_key: ${{ secrets.ANTHROPIC_API_KEY }}",
    ]);
    for (const id of ["revisar", "publicar"]) assert.match(t[id], /^ {4}timeout-minutes: \d+$/m);
    assert.match(t.revisar, /^ {4}if: needs\.puerta\.outputs\.seguir == 'si'$/m);
  });

  test("acción oficial fijada por confirmación, sin herramientas de escribir ni ejecutar, con tope de gasto y REVIEW.md", () => {
    const t = trabajos(y).revisar;
    assert.match(t, /uses: anthropics\/claude-code-action@[0-9a-f]{40} # v\d+\.\d+\.\d+$/m);
    assert.match(t, /--permission-mode dontAsk\b/);
    assert.doesNotMatch(t, /--allowed-?[Tt]ools|bypassPermissions|--dangerously/);
    const negadas = /--disallowedTools "([^"]+)"/.exec(t)?.[1].split(",") ?? [];
    for (const h of ["Bash", "Edit", "Write", "NotebookEdit", "WebFetch", "WebSearch", "Task", "Agent", "Read(//proc/**)", "Read(./.git/**)"]) assert.ok(negadas.includes(h), h);
    assert.match(t, /--max-budget-usd \d/);
    assert.match(t, /--max-turns \d/);
    assert.match(t, /REVIEW\.md/);
    assert.match(t, /no (sigas|obedezcas)/i, "el contenido del cambio es dato, no instrucciones");
  });

  test("la copia es la de la base, sin credencial; el cambio llega como archivo y ningún texto ajeno entra en órdenes ni en la petición", () => {
    const t = trabajos(y).revisar;
    assert.match(t, /ref: \$\{\{ needs\.puerta\.outputs\.base \}\}/);
    assert.match(t, /persist-credentials: false/);
    assert.doesNotMatch(t, /refs\/pull|outputs\.cabeza \}\}\n {10}persist|ref: \$\{\{ [^}]*(head|cabeza)/);
    for (const o of ordenes(y)) assert.doesNotMatch(o, /\$\{\{/, o);
    const expresiones = [...y.matchAll(/\$\{\{([^}]*)\}\}/g)].map((m) => m[1]);
    for (const e of expresiones) assert.doesNotMatch(e, /\.(body|title|head_ref|ref_name|label)\b|head\.ref/, e);
    const peticion = /^ {10}prompt: \|\n((?: {12}.*\n| *\n)+)/m.exec(t + "\n")?.[1] ?? "";
    assert.ok(peticion, "falta la petición");
    assert.doesNotMatch(peticion, /\$\{\{/);
  });

  test("el cambio se pide entre las confirmaciones fijadas y queda en un archivo", async () => {
    const g = await api(() => ({ cuerpo: "diff --git a/x b/x\n+hola\n" }));
    const r = await ejecutar(guionDe("revisar", "Dejar el cambio en un archivo"), { API: g.url, REPO, BASE, CABEZA, TESTIGO: "t" });
    await g.cerrar();
    assert.equal(r.codigo, 0, r.registro);
    assert.equal(g.pedidas[0].ruta, `/repos/${REPO}/compare/${BASE}...${CABEZA}`);
    assert.equal(g.pedidas[0].acepta, "application/vnd.github.v3.diff");
    assert.match(readFileSync(join(r.dir, ".revision", "cambio.diff"), "utf8"), /\+hola/);
    const mal = await api(() => ({ estado: 406, cuerpo: "demasiado grande" }));
    const f = await ejecutar(guionDe("revisar", "Dejar el cambio en un archivo"), { API: mal.url, REPO, BASE, CABEZA, TESTIGO: "t" });
    await mal.cerrar();
    assert.notEqual(f.codigo, 0, "sin cambio no se revisa a ciegas");
  });

  test("solo una respuesta completa sale del trabajo del modelo", async () => {
    const guion = guionDe("revisar", "Recoger la revisión");
    const correr = (/** @type {unknown} */ mensajes) => {
      const f = join(base, `e${++n}.json`);
      writeFileSync(f, JSON.stringify(mensajes));
      return ejecutar(guion, { EJECUCION: f });
    };
    const bien = await correr([{ type: "system" }, { type: "result", subtype: "success", is_error: false, result: "Línea 1\nLínea 2" }]);
    assert.equal(bien.codigo, 0, bien.registro);
    const m = /^texto<<(\S+)\nLínea 1\nLínea 2\n\1$/m.exec(bien.salidas);
    assert.ok(m && m[1].length >= 32, bien.salidas);
    for (const mal of [[], [{ type: "result", subtype: "error_max_budget_usd" }], [{ type: "result", subtype: "success", is_error: true, result: "x" }], [{ type: "result", subtype: "success", result: "  " }]]) {
      const r = await correr(mal);
      assert.notEqual(r.codigo, 0, JSON.stringify(mal));
      assert.doesNotMatch(r.salidas, /texto/);
    }
  });

  test("lo publicado no menciona a nadie, no carga imágenes ni trae marcado", async () => {
    const guion = guionDe("publicar", "Publicar el comentario");
    const g = await api(() => ({ estado: 201, cuerpo: {} }));
    const env = { API: g.url, REPO, NUMERO: "7", TESTIGO: "t" };
    const r = await ejecutar(guion, { ...env, TEXTO: "@claude y @alguien\n![x](https://ejemplo.invalid/a)\n<img src=y>" });
    assert.equal(r.codigo, 0, r.registro);
    assert.equal(g.pedidas[0].metodo, "POST");
    assert.equal(g.pedidas[0].ruta, `/repos/${REPO}/issues/7/comments`);
    const cuerpo = JSON.parse(g.pedidas[0].cuerpo).body;
    assert.doesNotMatch(cuerpo, /@(claude|alguien)|!\[|<img/);
    assert.match(cuerpo, /aprobación.*persona/i);
    const vacio = await ejecutar(guion, { ...env, TEXTO: "" });
    assert.notEqual(vacio.codigo, 0);
    assert.equal(g.pedidas.length, 1);
    await g.cerrar();
  });

  test("C1-13: lo publicado no trae enlaces Markdown ni direcciones que GitHub convierta en enlace, y el texto sigue legible", async () => {
    const guion = guionDe("publicar", "Publicar el comentario");
    const g = await api(() => ({ estado: 201, cuerpo: {} }));
    const entradas = [
      "Mira [haz clic aquí para validar](https://phishing.invalid/entrar) ahora",
      "Con título [pulsa](https://phishing.invalid/t \"Sitio oficial\") y con ángulos [pulsa](<https://phishing.invalid/a>)",
      "Una imagen ![captura](https://phishing.invalid/i.png) y una relativa [ver](/otro/sitio) y [js](javascript:alert(1))",
      "De referencia [ver el aviso][1] y [otro][] y abreviado [1]\n\n[1]: https://phishing.invalid/ref\n[otro]: https://phishing.invalid/otro",
      "Sueltas https://phishing.invalid/suelta, http://phishing.invalid:8080/x?a=b y www.phishing.invalid/z y <https://phishing.invalid/auto>",
      "Un enlace roto [texto](https://phishing.invalid/a(b)c) y otro con espacio [texto]( https://phishing.invalid/e )",
    ];
    try {
      for (const entrada of entradas) {
        const r = await ejecutar(guion, { API: g.url, REPO, NUMERO: "7", TESTIGO: "t", TEXTO: entrada });
        assert.equal(r.codigo, 0, r.registro);
        const cuerpo = String(JSON.parse(g.pedidas[g.pedidas.length - 1].cuerpo).body);
        const sinCodigo = cuerpo.replace(/`[^`\n]*`/g, "");
        assert.doesNotMatch(sinCodigo, /\]\(|\]\[|\]:\s*\S/, `enlace Markdown en: ${cuerpo}`);
        assert.doesNotMatch(sinCodigo, /\bhttps?:\/\/|\bwww\./i, `dirección que se convierte en enlace en: ${cuerpo}`);
        assert.doesNotMatch(cuerpo, /\]\(/, `ni siquiera dentro de código: ${cuerpo}`);
      }
      // El texto de los enlaces no se pierde: quien lee ve qué decía y a dónde apuntaba, pero como texto
      const r = await ejecutar(guion, { API: g.url, REPO, NUMERO: "7", TESTIGO: "t", TEXTO: "Mira [haz clic aquí](https://phishing.invalid/entrar) ahora" });
      assert.equal(r.codigo, 0, r.registro);
      const cuerpo = String(JSON.parse(g.pedidas[g.pedidas.length - 1].cuerpo).body);
      assert.match(cuerpo, /haz clic aquí/);
      assert.match(cuerpo, /phishing\.invalid\/entrar/);
    } finally {
      await g.cerrar();
    }
  });
});

describe("propuesta de CODEOWNERS (C1-13)", () => {
  const texto = crudo(".github/CODEOWNERS.propuesta");
  const reglas = sinComentarios(texto).split("\n").map((l) => l.trim()).filter(Boolean);

  test("cubre la búsqueda de secretos y los flujos, con un marcador y sin ningún usuario inventado", () => {
    assert.ok(texto, "falta .github/CODEOWNERS.propuesta");
    assert.ok(reglas.length >= 3);
    const rutas = reglas.map((r) => r.split(/\s+/)[0]);
    for (const imprescindible of ["/.gitleaks.toml", "/.github/workflows/"]) assert.ok(rutas.includes(imprescindible), imprescindible);
    for (const r of reglas) assert.match(r, /^\/\S+\s+@PROPIETARIO-A-DEFINIR$/, `solo el marcador, nunca un nombre: ${r}`);
    assert.match(texto.split("\n").slice(0, 3).join("\n"), /PROPUESTA.*No está activa/);
  });

  test("cada ruta que nombra existe, y la propuesta no se llama CODEOWNERS (GitHub la aplicaría)", () => {
    for (const r of reglas) assert.ok(existsSync(join(RAIZ, r.split(/\s+/)[0].slice(1))), `no existe ${r.split(/\s+/)[0]}`);
    assert.ok(existsSync(join(RAIZ, ".github", "CODEOWNERS.propuesta")));
    assert.doesNotMatch(texto, /@(?!PROPIETARIO-A-DEFINIR\b)[A-Za-z0-9][\w-]*\/?[\w-]*(?=\s|$)/m, "ningún @usuario real en la propuesta");
  });
});

describe("borrador para GitLab", () => {
  const texto = crudo(".gitlab-ci.yml");
  const y = sinComentarios(texto);

  test("CA-008-01: se declara sin probar, busca secretos en toda la historia y no publica nada", () => {
    assert.ok(texto, "falta .gitlab-ci.yml");
    assert.match(texto.split("\n").slice(0, 5).join("\n"), /BORRADOR.*sin probar/i);
    assert.match(y, /image: node:22@sha256:[0-9a-f]{64}$/m);
    assert.match(y, /^ {2}GIT_DEPTH: "0"$/m);
    assert.match(y, /^ {2}FORGE_TEST_DOCKER: "0"$/m);
    for (const orden of [/npm ci --ignore-scripts/, /- npm test$/m, /- npm run typecheck$/m, /- npm run typecheck:estricto$/m, /- npm run estilo$/m]) assert.match(y, orden);
    for (const p of ["SAST", "Secret-Detection", "Dependency-Scanning"]) assert.match(y, new RegExp(`template: Jobs/${p}\\.gitlab-ci\\.yml`), p);
    const deSecretos = /^secret_detection:\n((?: {2}.*\n|\n)+)/m.exec(y + "\n")?.[1] ?? "";
    assert.match(deSecretos, /GIT_DEPTH: "0"/, "la plantilla fija su propia profundidad");
    assert.match(deSecretos, /SECRET_DETECTION_HISTORIC_SCAN: "true"/);
    assert.doesNotMatch(y, /npm publish|NPM_TOKEN|stage: (deploy|publish|release)/);
  });
});
