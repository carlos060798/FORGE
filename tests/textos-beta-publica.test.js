// @ts-check
/**
 * Spec 2026-12-05-textos-de-la-beta-publica. Lo que se puede decidir sin entender el texto: que no quede la beta cerrada,
 * que la instalación valga antes y después de publicar, que los ejemplos marcados como reales los produzca la orden y que
 * existan el plan, el formulario, la guía corta y los borradores. Que un texto se entienda o sea justo no lo mide nada.
 */
import "./helpers-sin-residuos.js";
import { test, describe, afterEach } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

import { CLI, ejecutar, escenario, matarPendientes } from "./fixtures/ciclo-guionizado.mjs";
import { aprobarSpecDePrueba } from "./helpers-spec-aprobada.js";
import { buscarNavegadorInstalado } from "../core/pedido/navegador.js";
import { motivoDeOmision } from "../scripts/copia-publica.mjs";
import { LINEAS_LOCALES } from "../core/instalacion/gitignore.js";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const leer = (/** @type {string} */ r) => readFileSync(join(RAIZ, r), "utf8").replace(/\r\n/g, "\n");

const PLAN = "docs/PLAN-DE-MEJORAS.md";
const GUIA = "docs/PROBAR-EN-5-MINUTOS.md";
const FORMULARIO = ".github/ISSUE_TEMPLATE/review_beta.md";
const ANUNCIOS = /** @type {const} */ (["docs/anuncio/anuncio-es.md", "docs/anuncio/anuncio-en.md"]);
const URL_FORMULARIO = "https://github.com/carlos060798/FORGE/issues/new?template=review_beta.md";

const ENTRADAS_ES = [
  "README.md", "QUICK-START.md", "SUPPORT.md", "SECURITY.md", "CONTRIBUTING.md",
  "docs/ESTADO-ACTUAL.md", "docs/LISTA-PREVIA-BETA.md", "docs/QUE-ES-FRAGUA.md", "docs/0-INDICE.md",
  "docs/QUIERO-CREAR-ALGO.md", "docs/QUIERO-INTEGRARLO-EN-MI-EQUIPO.md", "docs/getting-started.md",
  "docs/PRIMEROS-15-MINUTOS.md", PLAN, GUIA, ANUNCIOS[0],
];
const ENTRADAS_EN = ["README.en.md", "QUICK-START.en.md", ANUNCIOS[1]];

/** Lo que es historia o análisis fechado y no se reescribe. */
const HISTORIA = ["docs/archivo/", "docs/analisis/", "docs/informes/", "docs/investigacion/", "docs/guia-desde-cero/"];

/** Documentos vigentes: raíz, docs/, formularios y sitio. @returns {string[]} */
function vigentes() {
  /** @type {string[]} */
  const salida = [];
  const recorrer = (/** @type {string} */ dir, /** @type {boolean} */ hondo) => {
    for (const e of readdirSync(join(RAIZ, dir), { withFileTypes: true })) {
      const r = relative(RAIZ, join(RAIZ, dir, e.name)).split(sep).join("/");
      if (e.isDirectory()) { if (hondo && !HISTORIA.includes(`${r}/`)) recorrer(r, true); }
      else if (/\.(md|html|json)$/.test(r) || r === "docs-site/assets/data.js") salida.push(r);
    }
  };
  recorrer("", false);
  for (const d of ["docs", ".github", ".claude-plugin", "docs-site"]) recorrer(d, true);
  return salida.filter((r) => r !== "CHANGELOG.md" && r !== "package-lock.json" && !r.startsWith("tipos"));
}

const CERRADA = /beta\**\s+(?:es\s+|sigue\s+|de\s+la\s+5\.0\.0\s+es\s+)?\**cerrada|cerrada,?\s+por\s+invitaci|\bpor\s+invitaci[oó]n\b|closed,?\s+beta|closed,\s+by\s+invitation|\bby\s+invitation\b|invite[- ]only|\bpre-?beta\b/i;
const YA_PUBLICADO = /\bya\s+est[aá]\s+(publicad[oa]|en\s+npm)|\bdisponible\s+en\s+npm\b|\bis\s+(now\s+)?(published|available)\s+on\s+npm\b/i;

describe("R001: la beta es pública y experimental", () => {
  test("CA-001-01: ningún documento ni descripción vigente la presenta cerrada, por invitación o previa", () => {
    const malos = [];
    for (const r of vigentes()) {
      leer(r).split("\n").forEach((l, i) => { if (CERRADA.test(l)) malos.push(`${r}:${i + 1} ${l.trim().slice(0, 120)}`); });
    }
    assert.deepEqual(malos, []);
  });

  test("CA-001-01: la búsqueda detecta las formas retiradas (prueba de la prueba)", () => {
    for (const t of ["La beta es **cerrada, por invitación**", "beta cerrada", "closed beta, by invitation", "Fragua está en **pre-beta**", "Fragua is pre-beta"]) assert.match(t, CERRADA, t);
    for (const t of ["beta pública experimental", "public experimental beta", "La puerta quedó cerrada con prueba"]) assert.doesNotMatch(t, CERRADA, t);
  });

  for (const r of ENTRADAS_ES) {
    test(`CA-001-02: ${r} dice que es una beta pública experimental`, { skip: motivoDeOmision(RAIZ, r) ?? false }, () => {
      assert.match(leer(r).replace(/\*/g, ""), /beta pública (y )?experimental/i);
    });
  }
  for (const r of ENTRADAS_EN) {
    test(`CA-001-02: ${r} dice que es una beta pública experimental`, { skip: motivoDeOmision(RAIZ, r) ?? false }, () => {
      assert.match(leer(r).replace(/\*/g, ""), /public,? (and )?experimental beta/i);
    });
  }

  test("CA-001-02: las descripciones distribuidas lo dicen", () => {
    const mercado = JSON.parse(leer(".claude-plugin/marketplace.json"));
    const textos = [
      JSON.parse(leer("package.json")).description,
      JSON.parse(leer(".claude-plugin/plugin.json")).description,
      mercado.metadata.description,
      mercado.plugins[0].description,
    ];
    for (const t of textos) assert.match(t, /beta pública/i, t.slice(0, 80));
  });
});

describe("R002: instalar vale antes y después de publicar", () => {
  for (const r of [...ENTRADAS_ES, ...ENTRADAS_EN]) {
    test(`CA-002-01: ${r}: si da la orden del paquete, dice cómo saber si está publicado y la otra vía`, { skip: motivoDeOmision(RAIZ, r) ?? false }, () => {
      const t = leer(r);
      if (!t.includes("fragua@beta")) return;
      assert.ok(t.includes("npm view fragua version"), "falta cómo comprobar si está publicado");
      assert.ok(t.includes("npm install -g ."), "falta la vía desde el repositorio");
    });
  }

  test("CA-002-01: la portada, la guía corta y los anuncios dan las dos vías", () => {
    for (const r of ["README.md", "README.en.md", GUIA, ...ANUNCIOS].filter((x) => motivoDeOmision(RAIZ, x) === null)) {
      const t = leer(r);
      for (const orden of ["npm view fragua version", "npm install -g fragua@beta", "npm install -g ."]) assert.ok(t.includes(orden), `${r}: falta ${orden}`);
    }
  });

  test("CA-002-02: ningún documento afirma que ya está publicado", () => {
    const malos = [];
    for (const r of vigentes()) {
      leer(r).split("\n").forEach((l, i) => { if (YA_PUBLICADO.test(l) && !/\b(no|si|if|not)\b/i.test(l)) malos.push(`${r}:${i + 1} ${l.trim().slice(0, 120)}`); });
    }
    assert.deepEqual(malos, []);
  });
});

// ─── R003: salidas reales ────────────────────────────────────────────────────

const SIN_DOCKER = { DOCKER_HOST: "tcp://127.0.0.1:1", DOCKER_CONTEXT: "" };

function carpeta() {
  const base = realpathSync(mkdtempSync(join(tmpdir(), "textos-beta-")));
  const dir = join(base, "proyecto");
  mkdirSync(dir, { recursive: true });
  /** @type {NodeJS.ProcessEnv} */
  const env = { ...process.env, ...SIN_DOCKER, FORGE_HOME: join(base, "home"), FRAGUA_HOME: join(base, "home"), HOME: join(base, "yo"), USERPROFILE: join(base, "yo"), NO_COLOR: "1" };
  for (const k of ["ANTHROPIC_API_KEY", "CLAUDE_API_KEY", "OPENAI_API_KEY", "GEMINI_API_KEY", "FORGE_LLM_PROVIDER", "FRAGUA_LLM_PROVIDER", "OLLAMA_BASE_URL", "NODE_TEST_CONTEXT", "FORCE_COLOR"]) delete env[k];
  return { dir, env };
}

/** @param {{ dir: string, env: NodeJS.ProcessEnv }} p @param {string[]} args @param {string} [input] */
function fragua(p, args, input = "") {
  const r = spawnSync(process.execPath, [CLI, ...args], { cwd: p.dir, env: p.env, input, encoding: "utf8", timeout: 180_000 });
  return { codigo: r.status, salida: `${r.stdout ?? ""}\n${r.stderr ?? ""}` };
}

const PAGINA = `<!doctype html>
<html lang="es">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Mi página</title></head>
<body><h1>Horarios</h1><a href="tareas.html">Ver las tareas</a></body>
</html>
`;

const SIN_NAVEGADOR = buscarNavegadorInstalado(tmpdir()) === null ? "necesita Chrome, Edge o Chromium" : false;

/** Cada ejemplo marcado: cómo se produce y con qué código termina. `omitir`: por qué no se puede repetir en este equipo. */
const EJEMPLOS = /** @type {Record<string, { codigo: number, omitir?: string|false, correr: () => Promise<{ codigo: number | null, salida: string }> | { codigo: number | null, salida: string } }>} */ ({
  "paso-sin-aprobacion": { codigo: 1, correr: () => {
    const p = carpeta();
    const i = fragua(p, ["init", "--integracion", "claude"]);
    assert.equal(i.codigo, 0, i.salida);
    mkdirSync(join(p.dir, ".sdd", "especificaciones", "suma"), { recursive: true });
    writeFileSync(join(p.dir, ".sdd", "especificaciones", "suma", "spec.md"), "# Suma\n\nHace falta sumar dos números.\n");
    writeFileSync(join(p.dir, ".sdd", "estado.json"), JSON.stringify({ pipeline_step: "spec", spec_activa: "suma", spec_aprobado: false }));
    return fragua(p, ["step", "plan"]);
  } },
  "guardian-clave": { codigo: 2, correr: () => fragua(carpeta(), ["guardian", "evaluar"], JSON.stringify({ tool_name: "Bash", tool_input: { command: "echo $ANTHROPIC_API_KEY" } })) },
  "sitio-roto": { codigo: 1, correr: () => {
    const p = carpeta();
    writeFileSync(join(p.dir, "index.html"), PAGINA);
    return fragua(p, ["comprobar-sitio"]);
  } },
  "pedido-no-cumple": { codigo: 1, omitir: SIN_NAVEGADOR, correr: () => {
    const p = carpeta();
    const poner = (/** @type {string} */ r, /** @type {string} */ t) => { mkdirSync(dirname(join(p.dir, r)), { recursive: true }); writeFileSync(join(p.dir, r), t); };
    poner(".sdd/estado.json", JSON.stringify({ schemaVersion: "1.0", pipeline_step: "code", spec_activa: "lista" }));
    poner(".sdd/especificaciones/lista/spec.md", "# Lista de tareas\n\n- **CA-001-01** Lo que apunto sigue ahí al volver a abrir la página. [pantalla]\n- **CA-001-02** Puedo borrar una tarea.\n");
    poner("index.html", '<!doctype html><html lang="es"><meta charset="utf-8"><title>Tareas</title><label>Nueva tarea <input id="t"></label><button id="g">Guardar</button><p id="m"></p><ul id="l"></ul><script>g.onclick=()=>{const li=document.createElement("li");li.textContent=t.value;l.append(li);m.textContent="Guardado"}</script></html>');
    poner("tests/navegador/CA-001-01.json", JSON.stringify({ criterio: "CA-001-01", pasos: [{ abrir: "/" }, { escribir: "Comprar pan {unico}", en: "Nueva tarea" }, { pulsar: "Guardar" }, { esperar_texto: "Guardado" }, { recargar: true }, { comprobar_texto: "Comprar pan {unico}" }] }));
    // Con una carpeta personal vacía el navegador no llega a arrancar: usa la del equipo (su perfil es temporal en cualquier caso)
    for (const k of ["HOME", "USERPROFILE"]) if (process.env[k] !== undefined) p.env[k] = process.env[k];
    return fragua(p, ["pedido", "--probar"]);
  } },
  "comprobar-demostrado": { codigo: 0, omitir: process.env.FORGE_TEST_DOCKER === "1" ? false : "necesita Docker real (FORGE_TEST_DOCKER=1)", correr: () => {
    const p = carpeta();
    delete p.env.DOCKER_HOST; delete p.env.DOCKER_CONTEXT;
    for (const k of ["HOME", "USERPROFILE", "DOCKER_HOST", "DOCKER_CONTEXT"]) if (process.env[k] !== undefined) p.env[k] = process.env[k];
    const git = (/** @type {string[]} */ ...a) => assert.equal(spawnSync("git", ["-c", "user.email=t@ejemplo.test", "-c", "user.name=t", "-c", "commit.gpgsign=false", ...a], { cwd: p.dir }).status, 0);
    for (const d of ["src", "tests"]) mkdirSync(join(p.dir, d));
    writeFileSync(join(p.dir, "package.json"), JSON.stringify({ name: "precios", type: "module", scripts: { test: "node --test" } }));
    writeFileSync(join(p.dir, "src", "total.js"), "export const total = (a, b) => a - b;\n");
    git("init", "-q", "-b", "main"); git("add", "-A"); git("commit", "-qm", "antes");
    writeFileSync(join(p.dir, "src", "total.js"), "export const total = (a, b) => a + b;\n");
    writeFileSync(join(p.dir, "tests", "total.test.js"), 'import { test } from "node:test";\nimport assert from "node:assert";\nimport { total } from "../src/total.js";\ntest("total", () => { assert.equal(total(2, 3), 5); });\n');
    return fragua(p, ["comprobar"]);
  } },
  "ciclo-sin-modelo": { codigo: 0, correr: async () => {
    const e = escenario({ mutacion: "no" });
    writeFileSync(join(e.dir, ".sdd", "especificaciones", "s1", "spec.md"), "---\nid: s1\npruebas_en: equipo\n---\n\n# spec\n");
    aprobarSpecDePrueba(e.dir, { ...process.env, FORGE_HOME: e.home, FRAGUA_HOME: e.home });
    return ejecutar(e, ["run", "--tasks", "tareas.json"], { real: true, env: { ...SIN_DOCKER, NO_COLOR: "1" } });
  } },
});

/** @param {string} texto @returns {{ id: string, lineas: string[] }[]} */
export function ejemplosDe(texto) {
  return [...texto.matchAll(/<!-- salida-real: ([a-z-]+) -->\n+```text\n([\s\S]*?)\n```/g)].map((m) => ({ id: m[1], lineas: m[2].split("\n") }));
}

/**
 * Líneas del ejemplo que la salida real no tiene, en orden. «$ …» es la orden tecleada, una línea «…» dice que se
 * saltan líneas y «…» dentro de una línea, que ahí cambia algo entre ejecuciones.
 * @param {string[]} lineas @param {string} salida
 */
export function lineasInventadas(lineas, salida) {
  // eslint-disable-next-line no-control-regex
  const real = salida.replace(/\x1b\[[0-9;]*m/g, "").split("\n").map((l) => l.trim());
  let desde = 0;
  const faltan = [];
  for (const l of lineas.map((x) => x.trim())) {
    if (l === "" || l === "…" || l.startsWith("$ ")) continue;
    const patron = new RegExp(`^${l.split("…").map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join(".*")}$`);
    const i = real.findIndex((r, n) => n >= desde && patron.test(r));
    if (i < 0) faltan.push(l);
    else desde = i + 1;
  }
  return faltan;
}

describe("R003: los ejemplos de salida son reales", () => {
  afterEach(() => matarPendientes());

  test("CA-003-01: la comparación detecta una línea inventada o desordenada (prueba de la prueba)", () => {
    assert.deepEqual(lineasInventadas(["$ x", "uno", "…", "tres en … s"], "uno\ndos\ntres en 4.2 s"), []);
    assert.deepEqual(lineasInventadas(["dos", "uno"], "uno\ndos"), ["uno"]);
    assert.deepEqual(lineasInventadas(["cuatro"], "uno"), ["cuatro"]);
  });

  test("CA-003-01: la portada, su traducción y la guía corta traen ejemplos marcados", () => {
    for (const r of ["README.md", "README.en.md", GUIA]) assert.ok(ejemplosDe(leer(r)).length >= 2, r);
  });

  for (const [id, ejemplo] of Object.entries(EJEMPLOS)) {
    test(`CA-003-01: el ejemplo «${id}» lo produce la orden real`, { timeout: 300_000, skip: ejemplo.omitir ?? false }, async () => {
      const usos = ["README.md", "README.en.md", GUIA].flatMap((r) => ejemplosDe(leer(r)).filter((e) => e.id === id).map((e) => ({ r, ...e })));
      assert.ok(usos.length > 0, `ningún documento usa «${id}»`);
      const real = await ejemplo.correr();
      assert.equal(real.codigo, ejemplo.codigo, real.salida);
      for (const u of usos) assert.deepEqual(lineasInventadas(u.lineas, real.salida), [], `${u.r}:\n${real.salida}`);
    });
  }

  test("AY-07: el paso a plan sin aprobar no propone forzar, ni en la orden ni en sus ejemplos", async () => {
    const real = await EJEMPLOS["paso-sin-aprobacion"].correr();
    assert.equal(real.codigo, 1, real.salida);
    assert.match(real.salida, /fragua aprobar spec/);
    assert.doesNotMatch(real.salida, /--force|Para forzar/);
    for (const r of ["README.md", "README.en.md", "docs-site/assets/data.js"]) assert.doesNotMatch(leer(r), /Para forzar la transición/, r);
  });

  test("CA-003-01: no hay marcas sin quien las compruebe", () => {
    for (const r of ["README.md", "README.en.md", GUIA]) for (const e of ejemplosDe(leer(r))) assert.ok(EJEMPLOS[e.id], `${r}: ${e.id}`);
  });
});

describe("R004: plan de mejoras público", () => {
  test("CA-004-01: existe, se enlaza y separa lo experimental, lo probado, lo no probado, las fases y las opiniones", () => {
    const t = leer(PLAN);
    for (const titulo of [/^## .*experimental/im, /^## .*(Qué está probado|Lo probado)/im, /^## .*(no está probado|Sin probar)/im, /^## .*Fases/im, /^## .*(opini|review)/im]) assert.match(t, titulo);
    for (const dicho of [/modelo real/i, /Linux/, /macOS/, /simulad|dobles/i, /revisión independiente/i, /F1[\s\S]*F7/]) assert.match(t, dicho);
    for (const r of ["README.md", "README.en.md"]) assert.ok(leer(r).includes("](docs/PLAN-DE-MEJORAS.md)"), r);
    assert.ok(leer("docs/0-INDICE.md").includes("](PLAN-DE-MEJORAS.md)"));
  });

  test("CA-004-02: no lleva órdenes ni pasos para reproducir fallos", () => {
    assert.doesNotMatch(leer(PLAN), /^```/m);
  });
});

describe("R005: opinar es fácil", () => {
  test("CA-005-01: el formulario pide lo necesario, avisa de los secretos y manda la seguridad al canal privado", () => {
    assert.ok(existsSync(join(RAIZ, FORMULARIO)), FORMULARIO);
    const t = leer(FORMULARIO);
    assert.match(t, /^---\nname: .*[Rr]eview de la beta/);
    assert.match(t, /secretos/i);
    assert.match(t, /SECURITY\.md|Report a vulnerability/);
    for (const pide of [/Windows|sistema/i, /funcionó/i, /esperabas|entendió|entendiste/i]) assert.match(t, pide);
  });

  test("CA-005-01: las plantillas de fallos nombran el producto actual y avisan de los secretos", () => {
    for (const n of ["fallo.md"]) {
      const t = leer(`.github/ISSUE_TEMPLATE/${n}`);
      assert.doesNotMatch(t, /\bFORGE versión|Versión de FORGE|\bFORGE limpia/, n);
      assert.match(t, /secretos/i, n);
    }
  });

  test("CA-005-02: la guía corta no pide clave, gasto ni aislamiento, y termina en el formulario", () => {
    const t = leer(GUIA);
    assert.match(t, /sin clave/i);
    assert.match(t, /sin gasto/i);
    assert.match(t, /sin Docker/i);
    assert.match(t, /nadie ha medido|no se ha medido/i);
    assert.ok(t.includes(URL_FORMULARIO));
    for (const r of ["README.md", "README.en.md"]) assert.ok(leer(r).includes("](docs/PROBAR-EN-5-MINUTOS.md)"), r);
    assert.ok(leer("SUPPORT.md").includes(URL_FORMULARIO));
  });

  for (const r of ANUNCIOS) {
    test(`CA-005-03: ${r} es un borrador, dice que es experimental y pide opiniones sin cifras ni elogios`, { skip: motivoDeOmision(RAIZ, r) ?? false }, () => {
      const t = leer(r);
      assert.match(t, /^> \*\*(Borrador|Draft)/m);
      assert.match(t, /experimental/i);
      assert.match(t, /(modelo real|real model)/i);
      assert.match(t, /Linux/);
      assert.ok((t.match(/\?/g) ?? []).length >= 4, "pocas preguntas concretas");
      assert.ok(t.includes(URL_FORMULARIO));
      assert.doesNotMatch(t, /\d\s?%|revolucion|revolutionar|el mejor|\bthe best\b|\bblazing|\bpotente\b|\bpowerful\b|miles de|thousands of|estrellas|\bstars\b/i);
    });
  }
});

describe("R006: registro de cambios", () => {
  test("CA-006-01: lo no publicado empieza por una entrada del conjunto de la beta", () => {
    const sin = leer("CHANGELOG.md").split(/^## \[Unreleased\][^\n]*\n/m)[1] ?? "";
    const primera = sin.split(/^(?=### )/m).find((s) => s.startsWith("### ")) ?? "";
    assert.match(primera.split("\n")[0], /[Bb]eta pública experimental/);
    assert.ok(primera.includes("2026-12-05-textos-de-la-beta-publica"));
  });
});

// ─── Cierre de la beta (plan del 2026-12-06): lo que la portada promete ──────

const FINALIDAD_ES = /Fragua es un framework de desarrollo guiado por especificaciones en español: [^\n"]*?las demás herramientas son experimentales\./;
const FINALIDAD_EN = /Fragua is a specification-driven development framework in Spanish: [^\n"]*?the other tools are experimental\./;

/** Lo que no viaja: el repositorio, el estado, las pruebas, el registro de cambios y lo que package.json excluye del paquete. */
const NO_VIAJA = [".git/", "node_modules/", ".sdd/", "tests/", "CHANGELOG.md", "package-lock.json",
  ...JSON.parse(leer("package.json")).files.filter((/** @type {string} */ f) => f.startsWith("!")).map((/** @type {string} */ f) => f.slice(1))];

/** Archivos de texto de lo que viaja en el paquete, más las portadas. @returns {string[]} */
function textosQueViajan() {
  /** @type {string[]} */
  const salida = [];
  const recorrer = (/** @type {string} */ dir) => {
    for (const e of readdirSync(join(RAIZ, dir), { withFileTypes: true })) {
      const r = (dir === "" ? e.name : `${dir}/${e.name}`);
      if (NO_VIAJA.some((n) => (n.endsWith("/") ? `${r}/`.startsWith(n) : r === n))) continue;
      if (e.isDirectory()) recorrer(r);
      else if (/\.(md|json|js|mjs|toml|yaml|yml|html|txt)$/.test(r)) salida.push(r);
    }
  };
  recorrer("");
  return salida;
}

describe("F-16: una sola frase de finalidad", () => {
  test("la portada, la guía rápida y los tres manifiestos llevan la misma frase", () => {
    const mercado = JSON.parse(leer(".claude-plugin/marketplace.json"));
    const frase = FINALIDAD_ES.exec(leer("README.md"))?.[0];
    assert.ok(frase, "README.md no trae la frase de finalidad");
    for (const dicho of [/una persona aprueba la especificación/, /otro rol escribe las pruebas/, /código de salida/, /tope de gasto/, /Referencia: Claude Code en Windows/]) assert.match(frase, dicho);
    const textos = /** @type {const} */ ([
      ["QUICK-START.md", leer("QUICK-START.md")],
      ["package.json", JSON.parse(leer("package.json")).description],
      [".claude-plugin/plugin.json", JSON.parse(leer(".claude-plugin/plugin.json")).description],
      ["marketplace.json (metadata)", mercado.metadata.description],
      ["marketplace.json (plugin)", mercado.plugins[0].description],
    ]);
    for (const [nombre, texto] of textos) assert.equal(FINALIDAD_ES.exec(texto)?.[0], frase, nombre);
  });

  test("las dos traducciones llevan la misma frase traducida", () => {
    const frase = FINALIDAD_EN.exec(leer("README.en.md"))?.[0];
    assert.ok(frase, "README.en.md no trae la frase de finalidad");
    assert.equal(FINALIDAD_EN.exec(leer("QUICK-START.en.md"))?.[0], frase);
  });

  test("el manifiesto del plugin dice que no pone la orden en el PATH y los manifiestos nombran los mismos proveedores", () => {
    const mercado = JSON.parse(leer(".claude-plugin/marketplace.json"));
    const plugin = JSON.parse(leer(".claude-plugin/plugin.json")).description;
    assert.match(plugin, /no pone la orden fragua en el PATH/);
    const proveedores = (/** @type {string} */ t) => /Motor con proveedores ([^.]+)\./.exec(t)?.[1];
    const deReferencia = proveedores(JSON.parse(leer("package.json")).description);
    assert.ok(deReferencia, "package.json no nombra los proveedores");
    assert.equal(proveedores(plugin), deReferencia);
    assert.equal(proveedores(mercado.plugins[0].description), deReferencia);
  });

  test("«local-first» no está en las palabras clave ni en ningún texto que viaja", () => {
    const mercado = JSON.parse(leer(".claude-plugin/marketplace.json"));
    for (const claves of [JSON.parse(leer("package.json")).keywords, JSON.parse(leer(".claude-plugin/plugin.json")).keywords, mercado.plugins[0].keywords]) assert.ok(!claves.includes("local-first"));
    assert.deepEqual(textosQueViajan().filter((r) => /local-first/i.test(leer(r))), []);
  });
});

describe("F-17: la entrada no promete a quien no programa", () => {
  test("«Sin escribir código» y «una app funcional» no están en nada que viaja", () => {
    assert.deepEqual(textosQueViajan().filter((r) => /Sin escribir código|una app funcional/i.test(leer(r))), []);
  });

  test("la puerta de quien programa dice que todavía no hay funciones de equipo", () => {
    assert.match(leer("README.md").split(/^## /m)[1], /todavía sin funciones de equipo/);
  });
});

describe("F-18: coste y clave aparte", () => {
  test("la portada y los primeros pasos dicen que la clave se paga aparte de la suscripción y que el tope es una estimación", () => {
    for (const r of ["README.md", "docs/PRIMEROS-15-MINUTOS.md"]) {
      const t = leer(r).replace(/\*/g, "");
      assert.match(t, /aparte de tu suscripción/, r);
      assert.match(t, /estimación propia[^\n|]*no contrastada con (ninguna|una) factura/, r);
      assert.match(t, /G-11[^\n|]*PROBLEMAS-CONOCIDOS\.md/, r);
    }
    assert.match(leer("README.md"), /El camino ligero no usa clave/);
    assert.match(leer("README.en.md").replace(/\*/g, ""), /separate from your subscription/);
  });

  test("la guía de equipo pide una clave por persona", () => {
    assert.match(leer("docs/QUIERO-INTEGRARLO-EN-MI-EQUIPO.md").replace(/\*/g, ""), /una clave por persona/);
  });
});

describe("F-19: la promesa de aprobación lleva su límite al lado", () => {
  test("el párrafo que promete «una persona aprueba» dice qué prueba y qué no", () => {
    const parrafo = leer("README.md").split("\n").find((l) => l.includes("**una persona aprueba**"));
    assert.ok(parrafo, "README.md no trae la promesa");
    for (const dicho of [/alguien ejecutó la orden en una terminal/, /clave local/, /no prueba quién revisó/, /ni sirve de prueba ante un tercero/, /no es evidencia de control interno/]) assert.match(parrafo, dicho);
  });

  test("«firmado» y «verificable» no aparecen sin calificativo en la portada ni en los manifiestos", () => {
    const mercado = JSON.parse(leer(".claude-plugin/marketplace.json"));
    const textos = [
      ...leer("README.md").split("\n"),
      JSON.parse(leer("package.json")).description,
      JSON.parse(leer(".claude-plugin/plugin.json")).description,
      mercado.metadata.description,
      mercado.plugins[0].description,
    ];
    const sueltas = textos.flatMap((l) => [...l.matchAll(/(?<!\p{L})(firmad[oa]s?|verificables?)([^.;]*)/giu)].filter((m) => !/clave local/.test(m[2])).map((m) => m[0].slice(0, 100)));
    assert.deepEqual(sueltas, []);
  });
});

describe("F-20: aviso de datos", () => {
  /** El apartado de datos de la guía de primeros pasos. */
  const aviso = () => leer("docs/PRIMEROS-15-MINUTOS.md").split(/^(?=## )/m).find((s) => /^## \d+\. Datos: qué escribe Fragua/.test(s)) ?? "";

  test("el apartado existe y nombra cada ruta local, las verificaciones y la memoria global", () => {
    const t = aviso();
    assert.ok(t.length > 0, "docs/PRIMEROS-15-MINUTOS.md no trae el apartado de datos");
    const filas = t.split("\n").filter((l) => l.startsWith("| "));
    assert.equal(LINEAS_LOCALES.length, 7);
    for (const ruta of [...LINEAS_LOCALES, ".sdd/verificaciones/"]) assert.ok(filas.some((l) => l.includes(`\`${ruta}\``)), `falta la fila de ${ruta}`);
    assert.ok(filas.some((l) => /Memoria global de Claude Code/.test(l)), "falta la memoria global de Claude Code");
  });

  test("dice qué lleva el bloque del aprobador, que no se excluye de Git y cómo excluirlo", () => {
    const fila = aviso().split("\n").find((l) => l.startsWith("| `.sdd/verificaciones/`"));
    assert.ok(fila, "falta la fila de .sdd/verificaciones/");
    for (const dicho of [/`aprobador`/, /correo/, /nombre/, /usuario del sistema/, /\*\*No\.\*\*/, /\.gitignore/]) assert.match(fila, dicho);
  });

  test("dice a dónde van el código y las instrucciones, que no es un servicio y que no hay orden de purga", () => {
    const t = aviso();
    for (const dicho of [/no un servicio/, /van al proveedor que tú configures/, /`fragua desinstalar` no toca `\.sdd\/`/, /no existe una orden que purgue/]) assert.match(t, dicho);
  });

  test("la portada y la política de seguridad lo enlazan", () => {
    for (const r of ["README.md", "README.en.md", "SECURITY.md"]) assert.match(leer(r), /\]\(docs\/PRIMEROS-15-MINUTOS\.md#6-datos-[^)]*\)/, r);
  });
});

describe("F-25: cómo se quita, en la portada y en las cinco guías de entrada", () => {
  const GUIAS_CON_RETIRADA = ["README.md", "QUICK-START.md", GUIA, "docs/PRIMEROS-15-MINUTOS.md", "docs/QUIERO-CREAR-ALGO.md", "docs/QUIERO-INTEGRARLO-EN-MI-EQUIPO.md"];

  for (const r of GUIAS_CON_RETIRADA) {
    test(`${r}: da la secuencia, dice qué no quita y remite al apartado 5 de la guía de equipo`, () => {
      const t = leer(r);
      const ordenes = [...t.matchAll(/^(fragua desinstalar(?: --confirmar)?|npm uninstall -g fragua)\b/gm)].map((m) => m[1]);
      assert.deepEqual(ordenes, ["fragua desinstalar", "fragua desinstalar --confirmar", "npm uninstall -g fragua"]);
      const prosa = t.replace(/\*/g, "");
      assert.match(prosa, /No (se )?quita|no toca nunca/i);
      for (const dicho of [/`\.sdd\/`/, /instalación global|de tu ordenador|instalaste global/, /clave/]) assert.match(prosa, dicho);
      assert.match(t, /QUIERO-INTEGRARLO-EN-MI-EQUIPO\.md|^## 5\. Para quitarlo del proyecto$/m);
    });
  }

  test("la guía de equipo nombra .gitattributes entre lo que escribe y pide la misma versión para todos", () => {
    const t = leer("docs/QUIERO-INTEGRARLO-EN-MI-EQUIPO.md").replace(/\*/g, "");
    assert.ok((t.match(/`\.gitattributes`/g) ?? []).length >= 2, "al instalar y al quitar");
    assert.match(t, /Todo el equipo con la misma versión/);
    assert.match(t, /plugin de Claude Code/);
  });

  test("las traducciones traen la misma secuencia", () => {
    for (const r of ["README.en.md", "QUICK-START.en.md"]) {
      const ordenes = [...leer(r).matchAll(/^(fragua desinstalar(?: --confirmar)?|npm uninstall -g fragua)\b/gm)].map((m) => m[1]);
      assert.deepEqual(ordenes, ["fragua desinstalar", "fragua desinstalar --confirmar", "npm uninstall -g fragua"], r);
    }
  });
});

describe("F-22: ruta de lectura", () => {
  test("el índice abre con cinco enlaces de entrada y deja lo demás bajo «Referencia»", () => {
    const t = leer("docs/0-INDICE.md");
    const titulos = [...t.matchAll(/^## (.+)$/gm)].map((m) => m[1]);
    assert.deepEqual(titulos, ["Empieza aquí", "Referencia"]);
    const entrada = t.split(/^## /m)[1];
    const enlaces = entrada.split("\n").filter((l) => /^\d\. \[/.test(l)).map((l) => /\]\(([^)]+)\)/.exec(l)?.[1]);
    assert.deepEqual(enlaces, ["QUE-ES-FRAGUA.md", GUIA.replace("docs/", ""), "QUIERO-CREAR-ALGO.md", "QUIERO-INTEGRARLO-EN-MI-EQUIPO.md", "PRIMEROS-15-MINUTOS.md"]);
    assert.doesNotMatch(entrada, /guia-desde-cero/);
  });

  test("la portada dice cuál es la ruta recomendada y la puerta no técnica avisa de no borrar la carpeta", () => {
    assert.match(leer("README.md"), /\*\*Ruta recomendada:\*\*[^\n]*Todo lo demás es referencia/);
    const llana = leer("docs/QUIERO-CREAR-ALGO.md");
    assert.match(llana, /No borres la carpeta `FORGE`/);
    assert.match(llana, /`docs\/GLOSARIO\.md`/);
  });
});

describe("F-24: autoría con asistentes de IA y sitio de documentación fuera de lo anunciado", () => {
  test("la portada dice en claro que hubo asistentes de IA y que no consta una revisión del conjunto", () => {
    const fila = leer("README.md").split("\n").find((l) => l.startsWith("| Autoría |"));
    assert.ok(fila, "README.md no trae la fila de autoría");
    for (const dicho of [/se escribió con asistentes de IA/, /Medido el \d{4}-\d{2}-\d{2} sobre el commit `[0-9a-f]{7,}`/, /No consta que una persona haya revisado el conjunto/]) assert.match(fila, dicho);
    assert.doesNotMatch(fila, /\d\s?%/, "una cuenta de commits, no un porcentaje");
    assert.match(leer("README.en.md"), /^\| Authorship \|[^\n]*written with AI assistants/m);
  });

  test("el sitio de documentación no viaja en el paquete, no se anuncia y ningún texto que viaja enlaza su dirección", () => {
    const archivos = JSON.parse(leer("package.json")).files;
    assert.ok(!archivos.some((/** @type {string} */ f) => f.startsWith("docs-site")), "docs-site/ no va en el paquete");
    assert.match(leer("README.md"), /`docs-site\/` no viaja en el paquete[^\n]*no se anuncia con esta beta/);
    assert.ok(existsSync(join(RAIZ, "docs-site", "assets", "data.js")), "la decisión no mueve ni borra docs-site/");
    assert.deepEqual(textosQueViajan().filter((r) => !r.startsWith("docs-site/") && /carlos060798\.github\.io/.test(leer(r))), []);
  });
});

describe("F-30: no afiliación, licencia entrante y /sdd.compliance sin falsas garantías", () => {
  const CLAUSULA = "Al enviar una contribución aceptas que se publica bajo la licencia del proyecto (la de LICENSE) y que tienes derecho a ofrecerla.";

  test("la portada dice, en los dos idiomas, que Fragua no es un producto de los proveedores y herramientas que nombra", () => {
    assert.match(leer("README.md"), /^\*\*Sin afiliación\.\*\*[^\n]*no es un producto de ninguno de los proveedores y herramientas que nombra[^\n]*no está afiliado a ellos/m);
    assert.match(leer("README.en.md"), /^\*\*No affiliation\.\*\*[^\n]*not a product of any of the providers and tools it names[^\n]*not affiliated with them/m);
  });

  test("la guía de contribución, la plantilla de PR y la gobernanza llevan la misma cláusula de licencia entrante, y la licencia nombrada es la de LICENSE", () => {
    for (const r of ["CONTRIBUTING.md", ".github/PULL_REQUEST_TEMPLATE.md", "GOVERNANCE.md"]) assert.ok(leer(r).includes(CLAUSULA), `${r} no trae la cláusula de licencia entrante`);
    assert.match(leer(".github/PULL_REQUEST_TEMPLATE.md"), /^- \[ \] Al enviar una contribución aceptas/m);
    assert.match(leer("LICENSE").split("\n")[0], /^MIT License$/);
    assert.match(leer("CONTRIBUTING.md"), /Hoy \[LICENSE\]\(LICENSE\) es la licencia MIT/);
    assert.doesNotMatch(leer("CONTRIBUTING.md"), /Apache|GPL|BSD/);
  });

  test("los ejemplos de /sdd.compliance no citan números de control y van marcados como ilustrativos", () => {
    const t = leer("commands/sdd.compliance.md");
    const huecos = [...t.matchAll(/^Gap ([^:\n]+):[^\n]*\n([^\n]*)/gm)];
    assert.equal(huecos.length, 4);
    for (const [, id, siguiente] of huecos) {
      assert.match(id, /^[A-Z0-9]+-H\d+$/, `identificador con aspecto de número de control: ${id}`);
      assert.equal(siguiente, "(ejemplo ilustrativo, no verificado contra la norma)");
    }
    assert.doesNotMatch(t, /\bA\.\d+\.\d+|\bCC\d+\.\d+|\bArt\.\s*\d+|§\s*\d+|\b164\.\d+/, "número de control, criterio o artículo de una norma");
    assert.equal((t.match(/^Regulación:[^\n]*\n[^\n]*no verificado contra la norma\)$/gm) ?? []).length, 4);
  });

  test("el resumen de /sdd.compliance no marca marcos como conformes ni nombra agentes que no existen", () => {
    const t = leer("commands/sdd.compliance.md");
    assert.doesNotMatch(t, /^(?:Frameworks|Marcos)[^\n]*[✓✅]/m, "marca de conforme por marco");
    assert.match(t, /^Marcos revisados: [^\n]*\(revisados, no conformes\)$/m);
    assert.doesNotMatch(t, /\bauditor(?![a-záéíóúñ])|agente de auditoría/i);
    const agentes = readdirSync(join(RAIZ, "agents")).map((f) => f.replace(/\.md$/, ""));
    const lineas = [...t.matchAll(/^Agentes activos:\s+(.+)$/gm)].map((m) => m[1]);
    assert.equal(lineas.length, 1);
    const nombrados = lineas[0].split(",").map((n) => n.trim());
    assert.deepEqual(nombrados.filter((n) => !agentes.includes(n)), []);
    const marcados = [...t.matchAll(/^\s+✓ ([a-z-]+) \(/gm)].map((m) => m[1]);
    assert.ok(marcados.length >= 1);
    assert.deepEqual(marcados.filter((n) => !agentes.includes(n)), []);
  });
});
