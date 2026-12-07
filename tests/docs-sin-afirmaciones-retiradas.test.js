// @ts-check
/**
 * Spec 2026-11-29-documentacion-veraz, CA-V12: textos que ya se retiraron por falsos no vuelven a la documentación vigente.
 * Las líneas que advierten de NO usar el texto prohibido («No uses `npx forge`») se admiten.
 */
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative, resolve, dirname, sep } from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..");

/** Patrones prohibidos y por qué */
export const PROHIBIDOS = [
  { re: /npx\s+forge(?![-\w])/, motivo: "`npx forge` descargaría otro paquete llamado forge" },
  { re: /npx\s+fragua\b/, motivo: "el paquete aún no está publicado: `npx fragua` no funciona" },
  { re: /presupuesto\.tope_usd.*\b(sube|subir|subirlo|ampl[ií]a|ampliar)\b/i, motivo: "`presupuesto.tope_usd` solo puede bajar el tope: para subirlo usa FRAGUA_BUDGET_USD o `resume --presupuesto-extra`" },
  { re: /modo stub/i, motivo: "no existe un «modo stub» para el usuario" },
  { re: /C-07 abierto/, motivo: "C-07 se cerró con la spec guardian-cierre-c07" },
];

const EXCLUIDAS = ["docs/archivo/", "docs/analisis/", "docs/informes/", "docs/guia-desde-cero/", "RELEASE-CHECKLIST.md", "docs/PROBLEMAS-CONOCIDOS.md", ".sdd/", "node_modules/", ".git/", "tests/"];
// Incluye la forma inglesa de los documentos de entrada traducidos («Do not use `npx forge`», ADR-35)
const ADVIERTE = /\bdo\s+not\s+use\b|\bno\s+(uses|usar|funciona|est[aá]\s+publicado|sirve|puede|sube)\b|\bnunca\b|\bevita\b|sin publicar|descarga(r[ií]a)? otro|instala otro|\bsolo\s+puede\b|ya no hay|se ignora|por encima|manda sobre/i;

/** @param {string} dir @param {string[]} acc @param {string[]} excluidas */
function md(dir, acc = [], excluidas = EXCLUIDAS) {
  for (const nombre of readdirSync(dir)) {
    if (nombre === "node_modules" || nombre === ".git") continue;
    const ruta = join(dir, nombre);
    const rel = relative(RAIZ, ruta).split(sep).join("/");
    if ([...excluidas, "node_modules/", ".git/"].some((e) => (rel + "/").startsWith(e))) continue;
    if (statSync(ruta).isDirectory()) md(ruta, acc, excluidas);
    else if (/\.md$/.test(nombre) && nombre !== "CHANGELOG.md") acc.push(ruta);
  }
  return acc;
}

/**
 * @param {string} texto
 * @returns {{ linea: number, patron: string, motivo: string }[]}
 */
export function hallazgos(texto) {
  const salida = [];
  texto.split("\n").forEach((l, i) => {
    if (ADVIERTE.test(l)) return;
    for (const p of PROHIBIDOS) if (p.re.test(l)) salida.push({ linea: i + 1, patron: String(p.re), motivo: p.motivo });
  });
  return salida;
}

describe("documentación vigente: sin afirmaciones retiradas", () => {
  test("ningún documento vigente contiene un texto retirado", () => {
    const malos = [];
    for (const ruta of md(RAIZ)) {
      for (const h of hallazgos(readFileSync(ruta, "utf8"))) malos.push(`${relative(RAIZ, ruta)}:${h.linea} ${h.patron} (${h.motivo})`);
    }
    assert.deepEqual(malos, [], "corrige el documento (o, si es un aviso de no usarlo, escribe «No uses …»)");
  });

  test("la prueba detecta cada patrón prohibido (prueba de la prueba)", () => {
    for (const casos of ["usa npx forge init", "ejecuta npx fragua init", "presupuesto.tope_usd: 5 sirve para subir el tope", "el modo stub", "C-07 abierto"]) {
      assert.equal(hallazgos(casos).length, 1, casos);
    }
  });

  test("las advertencias de no usar el texto no se marcan, y un texto limpio tampoco", () => {
    assert.deepEqual(hallazgos("No uses `npx forge`: descargaría otro paquete."), []);
    assert.deepEqual(hallazgos("Instala con `npm install -g fragua`."), []);
  });
});

/**
 * Spec 2026-12-02-documentacion-al-dia, CA-001-01: frases que la auditoría del 2026-12-02 (H12) y sus cuatro correcciones
 * declararon falsas. Son frases literales, así que no admiten la excepción de las advertencias, y aquí SÍ se mira
 * `docs/PROBLEMAS-CONOCIDOS.md`. Cada una lleva un ejemplo que la prueba de la prueba exige detectar.
 */
export const RETIRADAS_AUDITORIA = [
  { re: /sin referencias a Claude Code/i, ejemplo: "adaptadas a tu herramienta (sin referencias a Claude Code ni a sus nombres)" },
  { re: /hoy solo hay roles `rol-\*`/i, ejemplo: "Agentes en el formato nativo de cada herramienta (hoy solo hay roles `rol-*`)." },
  { re: /Memoria por agente mediante hooks fuera de Claude Code\./, ejemplo: "- Memoria por agente mediante hooks fuera de Claude Code." },
  { re: /los agentes de Claude Code no existen como tales/i, ejemplo: "Subagentes: los agentes de Claude Code no existen como tales en tu herramienta" },
  { re: /Memoria automática por agente: en Claude Code/i, ejemplo: "- Memoria automática por agente: en Claude Code un hook la escribe" },
  { re: /el texto dice `Task\(/, ejemplo: "Donde el texto dice `Task(\"agente\", …)`" },
  { re: /nunca (pisa|fusiona) (uno|un archivo de hooks)[^.|]*exist/i, ejemplo: "`--con-hooks` nunca pisa un archivo de hooks existente" },
  { re: /El hook llama a la orden `fragua`/i, ejemplo: "- El hook llama a la orden `fragua`: debe estar instalada" },
  { re: /los hooks necesitan[^|\n]*la orden `fragua` en el PATH/i, ejemplo: "Los hooks necesitan Node ≥ 20 y la orden `fragua` en el PATH" },
  { re: /`fragua` en el PATH para cualquier hook/i, ejemplo: "Node ≥ 20 y `fragua` en el PATH para cualquier hook." },
  { re: /(se rompe o si falta|rompe o falta) `fragua`/i, ejemplo: "si el hook se rompe o si falta `fragua` en el PATH" },
  { re: /depende de que `fragua` esté en el/i, ejemplo: "solo si instalas con `--con-hooks` y depende de que `fragua` esté en el `PATH`" },
  { re: /guardián de Windsurf solo evalúa comandos/i, ejemplo: "el guardián de Windsurf solo evalúa comandos de terminal" },
  { re: /el de opencode, solo lectura/i, ejemplo: "el de opencode, solo lectura de archivos." },
  { re: /que solo ejecuta Claude Code/i, ejemplo: "apunta a un hook (context-manager) que solo ejecuta Claude Code" },
  { re: /no se ha probado en ninguna real/i, ejemplo: "(`--integracion`) no se ha probado en ninguna real" },
  { re: /sin probar en ninguna (herramienta )?real/i, ejemplo: "**Sin probar en ninguna herramienta real**" },
  { re: /adaptadas? \(?sin probar en real|versión adaptada, sin probar en real|adapted version, untested for real/i, ejemplo: "reciben una versión adaptada, sin probar en real" },
  { re: /anfitrión nativo|camino nativo|es nativo de Claude Code|native host|native path/i, ejemplo: "Su anfitrión nativo es Claude Code" },
  { re: /corre en modo `stub`|engine correrá/i, ejemplo: "sin clave, `run` corre en modo `stub`" },
  { re: /por último `anthropic`|uno desconocido avisa y usa `anthropic`/i, ejemplo: "uno desconocido avisa y usa `anthropic`" },
  { re: /solo existe con el prefijo antiguo/i, ejemplo: "permite editar; solo existe con el prefijo antiguo" },
  { re: /Los hooks son una integración con (\*\*)?Claude Code/i, ejemplo: "- Los hooks son una integración con **Claude Code**." },
  { re: /escrita para Claude Code; al instalar/i, ejemplo: "(`commands/`): escrita para Claude Code; al instalar en otra herramienta se adapta" },
  { re: /\*\*No\*\* recibe validación de convenciones/, ejemplo: "**No** recibe validación de convenciones, `settings.json`" },
  { re: /Lo que no existe fuera de Claude Code es el guardián/i, ejemplo: "Lo que no existe fuera de Claude Code es el guardián como hook." },
  { re: /cabecera `model:` (en|de) `agents\//i, ejemplo: "sale de su cabecera `model:` en `agents/*.md`" },
  { re: /`modelos:`\*\* solo admite las claves `opus`/, ejemplo: "- **`modelos:`** solo admite las claves `opus`, `sonnet` y `haiku`." },
  { re: /settings(\.json)?`? que instala el plugin|\(settings del plugin\)|plantilla que instala el plugin/i, ejemplo: "solo en el `settings.json` que instala el plugin" },
  { re: /la orden usa una ruta relativa/i, ejemplo: "que la herramienta lance el hook desde la raíz (la orden usa una ruta relativa)" },
  { re: /Son rutas exactas, no carpetas enteras/i, ejemplo: "Son rutas exactas, no carpetas enteras." },
  { re: /Rodeos (que no se detectan|declarados como NO detectados|\*\*declarados como NO detectados)/i, ejemplo: "**Rodeos que no se detectan:** `cd` a la carpeta" },
  { re: /la protección por contenido de las redirecciones no cambia|redirecciones a `\.sdd\/estado\.json`[^;\n]*siguen permitidas|protección de las redirecciones y de `sed -i` es \*\*por contenido/i, ejemplo: "las redirecciones a `.sdd/estado.json` que no nombran los campos de aprobación siguen permitidas" },
  { re: /solo atiende la revisión sin estado|no conectó con Gemini CLI/i, ejemplo: "solo atiende la revisión sin estado 2026-07-28" },
  { re: /Reproducida: tres pasadas|Reproduced: three runs/i, ejemplo: "| Suite | Reproducida: tres pasadas seguidas con 0 fallos |" },
  { re: /(Tres|3) skills de comandos pasan de las 500/i, ejemplo: "Tres skills de comandos pasan de las 500 líneas" },
  { re: /`aprobador`[^\n|]*siempre `null`/i, ejemplo: "- `aprobador` es siempre `null` (`cadena.js:502`)." },
  { re: /todos con `modelo: sonnet`|esenciales, en sonnet|essential agents, on sonnet/i, ejemplo: "seis agentes activos, todos con `modelo: sonnet`" },
];

/** @param {string} texto */
export function retiradas(texto) {
  const salida = [];
  texto.split("\n").forEach((l, i) => {
    for (const p of RETIRADAS_AUDITORIA) if (p.re.test(l)) salida.push({ linea: i + 1, patron: String(p.re) });
  });
  return salida;
}

/** Historia: no se reescribe. */
const HISTORIA = ["docs/archivo/", "docs/analisis/", "docs/informes/", "docs/investigacion/", "docs/guia-desde-cero/", "RELEASE-CHECKLIST.md", ".sdd/", "tests/"];

describe("documentación vigente: sin las afirmaciones falsas de la auditoría del 2026-12-02", () => {
  test("CA-001-01: ningún documento vigente contiene una frase retirada", () => {
    const malos = [];
    for (const ruta of md(RAIZ, [], HISTORIA)) {
      for (const h of retiradas(readFileSync(ruta, "utf8"))) malos.push(`${relative(RAIZ, ruta).split(sep).join("/")}:${h.linea} ${h.patron}`);
    }
    assert.deepEqual(malos, [], "el documento afirma algo que el código no hace: corrígelo");
  });

  test("CA-001-01: la prueba detecta cada frase retirada (prueba de la prueba)", () => {
    for (const p of RETIRADAS_AUDITORIA) assert.ok(retiradas(p.ejemplo).some((h) => h.patron === String(p.re)), `${p.re} no detecta su ejemplo`);
  });
});

/**
 * Spec cierre de la beta, F-10: nada «estable» ni «feature complete» en lo que viaja sobre la versión actual.
 * «feature complete» se busca en todos los documentos vigentes; «estable» solo en los dos archivos que hablan de la
 * versión y del contrato (en el resto es un adjetivo legítimo: «bloque estable» de la caché, «forma estable para comparar»…).
 * Se admite la frase que NIEGA la estabilidad de `latest` («no dice que la versión sea estable»).
 */
export const EXPRESIONES_VERSION = [
  { re: /feature[\s-]+complete/i, ejemplo: "2.6.0-beta.1  # Versión beta (feature complete)", todos: true },
  { re: /\bestables?\b/i, ejemplo: "npm install fragua@latest  # estable", todos: false },
];
const ARCHIVOS_VERSION = ["VERSIONING.md", "docs/contrato/LEEME.md"];
const NIEGA = /\bno\s+(dice|es|son)\b[^.]*\bestables?\b/i;

/** @param {string} texto @param {boolean} soloGlobales */
export function afirmacionesDeVersion(texto, soloGlobales = false) {
  const salida = [];
  texto.split("\n").forEach((l, i) => {
    for (const p of EXPRESIONES_VERSION) {
      if (soloGlobales && !p.todos) continue;
      if (p.re.test(l) && !NIEGA.test(l)) salida.push({ linea: i + 1, patron: String(p.re) });
    }
  });
  return salida;
}

describe("documentación vigente: nada «estable» ni «feature complete» sobre la versión actual (F-10)", () => {
  test("VERSIONING.md y el contrato no llaman estable a la versión; ningún documento vigente dice «feature complete»", () => {
    const malos = [];
    for (const ruta of md(RAIZ, [], HISTORIA)) {
      for (const h of afirmacionesDeVersion(readFileSync(ruta, "utf8"), true)) malos.push(`${relative(RAIZ, ruta).split(sep).join("/")}:${h.linea} ${h.patron}`);
    }
    for (const rel of ARCHIVOS_VERSION) {
      for (const h of afirmacionesDeVersion(readFileSync(join(RAIZ, rel), "utf8"))) malos.push(`${rel}:${h.linea} ${h.patron}`);
    }
    assert.deepEqual(malos, [], "la versión actual es una beta preliminar: no la llames estable ni «feature complete»");
  });

  test("la prueba detecta las dos expresiones y admite la negación (prueba de la prueba)", () => {
    for (const p of EXPRESIONES_VERSION) assert.equal(afirmacionesDeVersion(p.ejemplo).length, 1, p.ejemplo);
    assert.equal(afirmacionesDeVersion("Esta carpeta publica la forma **estable** del contrato").length, 1);
    assert.deepEqual(afirmacionesDeVersion("La etiqueta `latest` no dice que la versión sea estable."), []);
    assert.deepEqual(afirmacionesDeVersion("un bloque estable de la caché", true), []);
  });
});
