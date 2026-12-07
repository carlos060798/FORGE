// @ts-check
/**
 * Higiene de proyecto abierto (spec 2026-12-02-higiene-proyecto-abierto, fase E de la auditoría del 2026-12-01).
 * Casi todo es documentación: lo que se puede decidir sin entender el texto se comprueba aquí (que exista, que lleve el estado
 * honesto, que las cifras y las órdenes coincidan entre lenguas). Que el sentido sea el mismo lo sigue juzgando una persona.
 */
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const leer = (/** @type {string} */ r) => readFileSync(join(RAIZ, r), "utf8").replace(/\r\n/g, "\n");
const paquete = JSON.parse(leer("package.json"));

describe("R001: linter y formateador, propuesta", () => {
  const adr = readdirSync(join(RAIZ, ".sdd", "arquitectura")).find((f) => /^ADR-46-.*linter.*\.md$/i.test(f));
  test("CA-001-01: hay un ADR de linter en estado propuesta, con alternativas y consecuencias", () => {
    assert.ok(adr, "falta .sdd/arquitectura/ADR-46-*linter*.md");
    const t = leer(`.sdd/arquitectura/${adr}`);
    assert.match(t, /^> Estado: propuesta\b/m, "el ADR solo puede estar en propuesta");
    assert.match(t, /## Alternativas consideradas/);
    assert.match(t, /## Consecuencias/);
    assert.match(t, /biome/i);
    assert.match(t, /no bloqueante/i, "la adopción empieza sin bloquear la CI");
  });
  test("CA-001-01: la dependencia no se añade todavía", () => {
    const todas = { ...(paquete.dependencies ?? {}), ...(paquete.devDependencies ?? {}) };
    assert.deepEqual(Object.keys(todas).filter((n) => /biome|eslint|prettier/i.test(n)), []);
    assert.equal(paquete.scripts?.lint, undefined, "sin `lint` hasta que el dueño acepte el ADR");
  });
});

describe("R002: cobertura", () => {
  test("CA-002-01: COBERTURA.md fija un umbral provisional y dice cómo comprobarlo", () => {
    const t = leer("docs/COBERTURA.md");
    const i = t.indexOf("## Umbral");
    assert.ok(i >= 0, "falta la sección «Umbral»");
    const sec = t.slice(i, t.indexOf("\n## ", i + 5) === -1 ? undefined : t.indexOf("\n## ", i + 5));
    assert.match(sec, /provisional/i);
    for (const k of ["líneas", "ramas", "funciones"]) assert.match(sec, new RegExp(`${k}[^\\n]*\\d+\\s?%`, "i"), `sin valor para ${k}`);
    assert.match(sec, /--test-coverage-lines=\d+/);
    assert.match(sec, /2026-10-10/, "dice de qué medición sale");
    assert.match(sec, /volver a medir|medir de nuevo|mide de nuevo/i);
  });
});

describe("R003: política de seguridad", () => {
  test("CA-003-01: plazo de acuse de 14 días y canal privado; sigue sin plazo de corrección", () => {
    const t = leer("SECURITY.md");
    assert.match(t, /14 días naturales/);
    assert.match(t, /acuse de recibo|acusa(r|rá) recibo/i);
    assert.match(t, /Report a vulnerability/);
    assert.match(t, /plazo de corrección/i);
    assert.match(t, /acuerdo de nivel de servicio/i);
  });
});

describe("R004: publicación con procedencia", () => {
  // La spec 2026-12-04-publicacion-con-procedencia sustituye lo que este criterio decía de que el flujo no existía
  test("CA-004-01: la lista documenta --provenance e id-token, con la etiqueta beta, y dice que el flujo no se ha ejecutado", () => {
    const t = leer("RELEASE-CHECKLIST.md");
    assert.match(t, /npm publish[^\n]*--provenance/);
    assert.match(t, /id-token: write/);
    assert.match(t, /--tag beta/);
    assert.match(t, /sin ejecutar nunca/i);
    assert.equal(existsSync(join(RAIZ, ".github", "workflows", "publicar.yml")), true);
  });
});

describe("R005: modelos por nivel (la propuesta se aplicó después; spec 2026-12-02-modelos-vigentes)", () => {
  test("CA-005-01: la spec recoge la propuesta y el proveedor usa ya la generación 5.5", () => {
    const spec = leer(".sdd/especificaciones/2026-12-02-higiene-proyecto-abierto/spec.md");
    for (const id of ["claude-opus-5-5", "claude-sonnet-5-5", "claude-haiku-5-5"]) assert.ok(spec.includes(id), id);
    const p = leer("core/llm-providers/anthropic-provider.js");
    assert.match(p, /opus:\s+'claude-opus-5-5'/);
    assert.match(p, /sonnet:\s+'claude-sonnet-5-5'/);
    assert.match(p, /haiku:\s+'claude-haiku-5-5'/);
  });
});

describe("R006: entrada bilingüe", () => {
  const PARES = [["README.md", "README.en.md"], ["QUICK-START.md", "QUICK-START.en.md"]];
  /** Órdenes de terminal entre comillas invertidas que empiezan por fragua, forge o npm. */
  const ordenes = (/** @type {string} */ t) => [...new Set([...t.matchAll(/`((?:fragua|npm|git|npx)\s[^`\n]+)`/g)].map((m) => m[1].trim()))].sort();

  for (const [es, en] of PARES) {
    test(`CA-006-01: ${en} existe, dice que es traducción y se enlaza con ${es}`, () => {
      assert.ok(existsSync(join(RAIZ, en)), `falta ${en}`);
      const t = leer(en);
      const cabecera = t.split("\n").slice(0, 6).join("\n");
      assert.match(cabecera, /translation/i);
      assert.match(cabecera, /Spanish/i);
      assert.ok(cabecera.includes(`(${es})`), `la cabecera de ${en} enlaza a ${es}`);
      assert.ok(leer(es).includes(en), `${es} enlaza a ${en}`);
    });
    test(`CA-006-02: ${en} cita las mismas órdenes de terminal que ${es}`, () => {
      assert.deepEqual(ordenes(leer(en)), ordenes(leer(es)));
    });
    test(`CA-006-02: ${en} cita la misma versión que el paquete`, () => {
      assert.ok(leer(en).includes(paquete.version), `${en} no menciona ${paquete.version}`);
    });
  }

  test("CA-006-02: las cifras de componentes de README.en.md coinciden con las del original", () => {
    const es = leer("README.md"), en = leer("README.en.md");
    const cifra = (/** @type {string} */ t, /** @type {RegExp} */ r) => r.exec(t)?.[1];
    assert.equal(cifra(en, /(\d+) agents/i), cifra(es, /(\d+) agentes/i));
    assert.equal(cifra(en, /(\d+) commands/i), cifra(es, /(\d+) comandos/i));
    assert.equal(cifra(en, /(\d+) skills/i), cifra(es, /(\d+) skills/i));
  });

  test("CA-006-03: la traducción conserva los avisos de estado", () => {
    const en = leer("README.en.md");
    // La spec 2026-12-05-textos-de-la-beta-publica sustituye el estado anterior por el que decidió el dueño el 2026-12-04
    assert.match(en, /public experimental beta/i);
    assert.match(en, /Not published/i);
    assert.match(en, /Windows[^\n]*only supported platform|only supported platform[^\n]*Windows/i);
    assert.match(en, /Docker/);
    assert.match(leer("QUICK-START.en.md"), /not published on npm/i);
  });
});
