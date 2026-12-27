// @ts-check
/**
 * Coherencia entre lo que dicen los documentos y lo que hace el CÓDIGO (plan de cambios C1-03; informe 5 de la auditoría
 * del 2026-12-05, «alucinaciones y estilo»). Ninguna cifra ni lista está escrita aquí: todo se calcula leyendo el código y
 * los directorios, y cada fallo cita archivo y línea del documento que miente.
 *
 * Qué contrasta:
 *   1. Herramientas del implementador (`HERRAMIENTAS_CODER`): recuentos y listas en los documentos y en el contrato que el
 *      motor da al modelo.
 *   2. Agentes, comandos y skills: toda cifra «N agentes/comandos/skills» de los documentos vigentes tiene que ser una
 *      cifra que el código o el disco respaldan (total, solo lectura, perfil esencial, preset lean...).
 *   3. Órdenes de la CLI: cada `case` de `cli/index.js` tiene su apartado en `docs/referencia-cli.md`, y los que `fragua help`
 *      no lista lo dicen; ninguna orden `fragua <x>` citada en un documento deja de existir.
 *   4. Subórdenes de `fragua guardian` y anfitriones de `guardian probar`.
 *   5. Dependencias de ejecución de `package.json` frente a toda frase de «sin dependencias de ejecución».
 *   6. Lo que instala `init` (perfil esencial) frente a lo que dicen los documentos.
 *   7. Códigos de salida documentados frente a los del código.
 *
 * Alcance: los documentos vigentes (README, QUICK-START, CONTRIBUTING, SECURITY, GOVERNANCE, SUPPORT, VERSIONING, AGENTS,
 * `docs/`, el sitio y la constitución). Quedan fuera, y se dice por qué: lo que `docs/no-publicables.txt` aparta por
 * carpetas (informes y análisis internos con fecha), el CHANGELOG (es historia), y los documentos que SE DECLARAN
 * instantáneas fechadas (se comprueba que lo declaren: `EXENTOS_DECLARADOS`). Un documento nuevo que quiera quedar fuera
 * tiene que llevar «Documento histórico» en sus primeras líneas.
 *
 * Si esta prueba falla, se corrige el documento (o el código si el documento tiene razón), no esta prueba.
 */
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { HERRAMIENTAS_CODER } from "../core/ciclo/perfiles.js";
import { CONTRATO_CODER_TURNOS } from "../core/ciclo/contratos.js";
import { PERFILES } from "../core/instalacion/perfiles.js";
import { SALIDA, SALIDA_SIN_HERRAMIENTAS } from "../core/engine-cli.js";
import { CODIGOS } from "../core/verificar/resultado.js";
import { CODIGOS_SALIDA_MODO } from "../core/modos/tabla.js";
import { ANFITRIONES_PROBABLES } from "../core/instalacion/prueba-guardian.js";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const leer = (/** @type {string} */ r) => readFileSync(join(RAIZ, r), "utf8").replace(/\r\n/g, "\n");

// ─── Documentos que se contrastan ──────────────────────────────────────────────────────────────────────────────────────

/** Documentos que se declaran instantánea fechada: su índice o su cabecera lo dice, y la prueba lo comprueba. */
const EXENTOS_DECLARADOS = [
  { prefijo: "docs/guia-desde-cero/", archivo: "docs/guia-desde-cero/00-indice.md", frase: /cifras y salidas de esta guía son de su fecha/i },
  { prefijo: "docs/investigacion/", archivo: null, frase: /^(?:Fecha|Consulta): \d{4}-\d{2}-\d{2}/m },
];

/** Carpetas que no viajan: las que `docs/no-publicables.txt` aparta y las que `package.json` excluye de `files` con «!». */
const CARPETAS_APARTADAS = [
  ...leer("docs/no-publicables.txt").split("\n").map((l) => l.trim()).filter((l) => l.endsWith("/") && !l.startsWith("#")),
  ...JSON.parse(leer("package.json")).files.filter((/** @type {string} */ f) => f.startsWith("!docs/") && f.endsWith("/")).map((/** @type {string} */ f) => f.slice(1)),
];

/** @param {string} dir @param {string[]} salida */
function recorrer(dir, salida) {
  for (const e of readdirSync(join(RAIZ, dir), { withFileTypes: true })) {
    const ruta = `${dir}/${e.name}`;
    if (e.isDirectory()) { if (!CARPETAS_APARTADAS.includes(`${ruta}/`)) recorrer(ruta, salida); }
    else if (e.name.endsWith(".md")) salida.push(ruta);
  }
}

/** ¿El documento se declara histórico (marca expresa en sus primeras líneas) o instantánea fechada declarada? @param {string} ruta @param {string} texto */
function exento(ruta, texto) {
  if (texto.split("\n").slice(0, 15).some((l) => /documento hist[óo]rico/i.test(l))) return true;
  return EXENTOS_DECLARADOS.some((e) => ruta.startsWith(e.prefijo) && (e.archivo === null ? e.frase.test(texto.split("\n").slice(0, 8).join("\n")) : e.frase.test(leer(e.archivo))));
}

const RAIZ_DOCS = ["README.md", "README.en.md", "QUICK-START.md", "QUICK-START.en.md", "CONTRIBUTING.md", "SECURITY.md", "GOVERNANCE.md", "SUPPORT.md", "VERSIONING.md", "AGENTS.md", ".sdd/memoria/constitucion.md", "docs-site/index.html", "docs-site/assets/data.js"];

/** @type {string[]} */
const todos = [...RAIZ_DOCS.filter((r) => existsSync(join(RAIZ, r)))];
recorrer("docs", todos);

/** @typedef {{ archivo: string, n: number, texto: string }} Linea */
/** Líneas de todos los documentos vigentes. @type {Linea[]} */
const LINEAS = [];
for (const archivo of todos) {
  const texto = leer(archivo);
  if (exento(archivo, texto)) continue;
  texto.split("\n").forEach((t, i) => LINEAS.push({ archivo, n: i + 1, texto: t }));
}
const cita = (/** @type {Linea} */ l) => `${l.archivo}:${l.n}`;
const resumen = (/** @type {string} */ t, /** @type {number} */ i = 0, /** @type {number} */ largo = 150) => t.slice(Math.max(0, i - 50), i + largo).trim();

/** Falla con la lista completa de errores, cada uno con archivo y línea. @param {string[]} errores @param {string} encabezado */
function sinErrores(errores, encabezado) {
  assert.deepEqual(errores, [], `${encabezado}\n  ${errores.join("\n  ")}`);
}

const PALABRAS = /** @type {Record<string, number>} */ ({ dos: 2, tres: 3, cuatro: 4, cinco: 5, seis: 6, siete: 7, ocho: 8, nueve: 9, diez: 10, once: 11, doce: 12, trece: 13, catorce: 14, quince: 15, veinte: 20, treinta: 30 });
const NUMERO = `\\d+|${Object.keys(PALABRAS).join("|")}`;
const aNumero = (/** @type {string} */ s) => (/^\d+$/.test(s) ? Number(s) : PALABRAS[s.toLowerCase()]);

// ─── Cosas que se calculan del código y de los directorios ─────────────────────────────────────────────────────────────

const nombres = (/** @type {string} */ dir) => readdirSync(join(RAIZ, dir)).filter((f) => f.endsWith(".md"));
const AGENTES = nombres("agents").length;
const COMANDOS = nombres("commands").length;
const COMANDOS_SDD = nombres("commands").filter((f) => /^sdd\.[^.]+\.md$/.test(f)).length;
const SKILLS = readdirSync(join(RAIZ, "skills"), { withFileTypes: true }).filter((e) => (e.isFile() && e.name.endsWith(".md")) || (e.isDirectory() && existsSync(join(RAIZ, "skills", e.name, "SKILL.md")))).length;

const SOLO_LECTURA = (() => {
  const m = /export const AGENTES_SOLO_LECTURA = Object\.freeze\(\[([\s\S]*?)\]\)/.exec(leer("core/evidencia/guardian-reglas.js"));
  assert.ok(m, "no se encontró AGENTES_SOLO_LECTURA en core/evidencia/guardian-reglas.js");
  return [...m[1].matchAll(/'([a-z-]+)'/g)].length;
})();
const LEAN = [...(leer("presets/lean.yaml").split(/^agentes:/m)[1] ?? "").matchAll(/^ {2}([\w-]+):\s*\n\s+activo: true/gm)].length;
const ESENCIAL = PERFILES.esencial;
const PRINCIPALES = (() => {
  const t = leer("docs/GLOSARIO.md");
  const i = t.indexOf("comandos principales que avanzan el pipeline linealmente");
  return i < 0 ? 0 : (t.slice(i).split("\n").slice(1).join("\n").match(/^\d+\.\s+`\/sdd\./gm) ?? []).length;
})();

/** Frases que cuentan cómo eran las cosas: una cifra vieja dicha como historia no es una afirmación sobre hoy. */
const HISTORIA = /hasta (el |esa |la |que )|antes (de|del) |se instalaban|llegaban|\beran\b|hab[íi]a\b|se retir|sustituy|reemplaz|de su fecha|entonces|ley[óo](?![a-z])/i;

/** Cifras que el código o el disco respaldan, por familia. */
const RESPALDADAS = /** @type {Record<string, Map<number, string>>} */ ({
  agentes: new Map([[AGENTES, "agentes en agents/"], [SOLO_LECTURA, "agentes de solo lectura del guardia"], [AGENTES - SOLO_LECTURA, "agentes que pueden escribir"], [LEAN, "agentes activos del preset lean"], [ESENCIAL.agentes?.length ?? -1, "agentes del perfil esencial"]]),
  comandos: new Map([[COMANDOS, "comandos en commands/"], [ESENCIAL.comandos?.length ?? -1, "comandos del perfil esencial"], [PRINCIPALES, "comandos principales del glosario"]]),
  skills: new Map([[SKILLS, "skills en skills/"], [ESENCIAL.skills?.length ?? -1, "skills del perfil esencial"]]),
});

// ─── 1. Herramientas del implementador ─────────────────────────────────────────────────────────────────────────────────

describe("herramientas del implementador (HERRAMIENTAS_CODER)", () => {
  const N = HERRAMIENTAS_CODER.length;
  const dicen = (/** @type {string} */ t) => HERRAMIENTAS_CODER.filter((h) => new RegExp(`\\b${h}\\b`).test(t)).length;

  test("la lista de herramientas no está vacía", () => assert.ok(N > 0));

  test("todo recuento «N herramientas» de una frase sobre el implementador coincide con las del perfil", () => {
    const errores = [];
    const re = new RegExp(`\\b(${NUMERO})\\s+(herramientas|operaciones|acciones)\\b`, "gi");
    for (const l of LINEAS) {
      const habla = /implementador|herramientas cerradas|por turnos|\bcoder\b|ninguna (más|otra)/i.test(l.texto) || dicen(l.texto) >= 3;
      if (!habla) continue;
      for (const m of l.texto.matchAll(re)) {
        if (/\b(MCP|perfil `?(completo|verificacion|guardian))\b/i.test(resumen(l.texto, m.index, 60)) && dicen(l.texto) < 3) continue;
        if (aNumero(m[1]) !== N) errores.push(`${cita(l)}: dice «${m[0]}» y el perfil del implementador tiene ${N} (core/ciclo/perfiles.js HERRAMIENTAS_CODER): ${resumen(l.texto, m.index)}`);
      }
    }
    sinErrores(errores, "Un documento cuenta mal las herramientas del implementador:");
  });

  test("toda lista que nombra todas las herramientas menos una las nombra todas", () => {
    const errores = [];
    for (const l of LINEAS) {
      const d = dicen(l.texto);
      if (d >= N - 1 && d < N) errores.push(`${cita(l)}: lista ${d} de las ${N} herramientas (faltan ${HERRAMIENTAS_CODER.filter((h) => !new RegExp(`\\b${h}\\b`).test(l.texto)).join(", ")}): ${resumen(l.texto)}`);
    }
    sinErrores(errores, "Una lista de herramientas del implementador está incompleta:");
  });

  test("la tabla de herramientas de docs/ciclo-verificado.md tiene una fila por cada una", () => {
    const filas = leer("docs/ciclo-verificado.md").split("\n").filter((l) => l.startsWith("|"));
    const faltan = HERRAMIENTAS_CODER.filter((h) => !filas.some((f) => f.split("|")[1]?.includes(`\`${h}\``)));
    assert.deepEqual(faltan, [], `docs/ciclo-verificado.md no tiene fila para: ${faltan.join(", ")}`);
  });

  test("el contrato que el motor da al modelo (core/ciclo/contratos.js) nombra todas las herramientas que ofrece", () => {
    const faltan = HERRAMIENTAS_CODER.filter((h) => !new RegExp(`\\b${h}\\b`).test(CONTRATO_CODER_TURNOS));
    const linea = leer("core/ciclo/contratos.js").split("\n").findIndex((l) => l.includes("y ninguna otra")) + 1;
    assert.deepEqual(faltan, [], `core/ciclo/contratos.js:${linea}: CONTRATO_CODER_TURNOS dice «estas herramientas y ninguna otra» y no nombra: ${faltan.join(", ")}`);
  });
});

// ─── 2. Agentes, comandos y skills ─────────────────────────────────────────────────────────────────────────────────────

describe("cifras de agentes, comandos y skills", () => {
  test("las cifras de referencia no son cero", () => assert.ok(AGENTES > 0 && COMANDOS > 0 && SKILLS > 0 && COMANDOS_SDD > 0 && SOLO_LECTURA > 0 && LEAN > 0));

  test("toda cifra «N agentes/comandos/skills» que parezca un total la respalda el código o el disco", () => {
    const errores = [];
    const re = new RegExp(`\\b(${NUMERO})\\b(?:\\*{0,2})\\s+(?:(?:<code>/sdd\\.\\*</code>|\`/sdd\\.\\*\`)\\s+)?(agentes|agents|comandos|commands|skills)\\b`, "gi");
    for (const l of LINEAS) {
      for (const m of l.texto.matchAll(re)) {
        const palabra = m[2].toLowerCase();
        const familia = palabra.startsWith("agent") ? "agentes" : palabra.startsWith("command") || palabra === "comandos" ? "comandos" : "skills";
        const n = aNumero(m[1]);
        const total = familia === "agentes" ? AGENTES : familia === "comandos" ? COMANDOS : SKILLS;
        // Solo las cifras que parecen un total desfasado (a menos de 4 del total real): un recuento de subconjunto («dos agentes
        // leen el cambio») no se puede juzgar sin entender la frase, y los del perfil esencial tienen su comprobación aparte
        if (!RESPALDADAS[familia].has(n) && Math.abs(n - total) <= 3 && !HISTORIA.test(l.texto)) {
          const validas = [...RESPALDADAS[familia]].filter(([k]) => k >= 0).map(([k, v]) => `${k} ${v}`).join("; ");
          errores.push(`${cita(l)}: «${m[0]}» (...${resumen(l.texto, /** @type {number} */ (m.index), 90)}...): el código respalda solo ${validas}`);
        }
      }
    }
    sinErrores(errores, "Cifras que parecen un total y ni el código ni el disco respaldan:");
  });

  test("«N comandos /sdd.*» cuenta los archivos sdd.<nombre>.md, no el total con /forge, /compact y /sdd", () => {
    const errores = [];
    const re = new RegExp(`\\b(${NUMERO})\\b\\*{0,2}\\s+(?:comandos|commands)\\s*(?:\\(\\s*)?(?:<code>/sdd\\.\\*</code>|\`/sdd\\.\\*\`)`, "gi");
    for (const l of LINEAS) {
      for (const m of l.texto.matchAll(re)) {
        const despues = l.texto.slice(/** @type {number} */ (m.index) + m[0].length, /** @type {number} */ (m.index) + m[0].length + 80);
        if (/\/forge|\/compact/.test(despues)) continue; // «38 comandos (/sdd.*, /forge y /compact)»: el total, dicho entero
        if (aNumero(m[1]) !== COMANDOS_SDD) errores.push(`${cita(l)}: «${m[0]}»: hay ${COMANDOS_SDD} archivos commands/sdd.<nombre>.md; los ${COMANDOS} de commands/ incluyen además forge, compact y sdd (di el total sin atarlo a «/sdd.*» o nombra los tres): ${resumen(l.texto, /** @type {number} */ (m.index), 120)}`);
      }
    }
    sinErrores(errores, "«/sdd.*» no abarca todos los comandos:");
  });
});

// ─── 3. Órdenes de la CLI ──────────────────────────────────────────────────────────────────────────────────────────────

const INDEX = leer("cli/index.js");
/** Órdenes del despacho de `cli/index.js` (sin opciones sueltas ni alias de ayuda). */
const ORDENES = [...INDEX.slice(INDEX.indexOf("switch (comando)")).matchAll(/^ {4}case "([a-z][a-z-]*)":/gm)].map((m) => m[1]).filter((o) => !["help", "ayuda"].includes(o));
const AYUDA = (() => {
  const r = spawnSync(process.execPath, [join(RAIZ, "cli", "index.js"), "help", "--todo"], { encoding: "utf8", timeout: 60_000, cwd: RAIZ });
  assert.equal(r.status, 0, `fragua help salió con ${r.status}: ${r.stderr}`);
  return r.stdout;
})();
const REFERENCIA = leer("docs/referencia-cli.md");
/** Apartado `### \`orden\`` de referencia-cli.md. @param {string} orden */
const apartado = (orden) => {
  const m = new RegExp(`^### \`${orden}\`[^\\n]*\\n([\\s\\S]*?)(?=^#{2,3} )`, "m").exec(REFERENCIA);
  return m ? { texto: m[0], linea: REFERENCIA.slice(0, m.index).split("\n").length } : null;
};

describe("órdenes de la CLI", () => {
  test("se leyeron órdenes del despacho", () => assert.ok(ORDENES.length > 20 && ORDENES.includes("init") && ORDENES.includes("guardian"), ORDENES.join(",")));

  test("toda orden del despacho tiene su apartado en docs/referencia-cli.md", () => {
    const sin = ORDENES.filter((o) => !apartado(o));
    assert.deepEqual(sin, [], `docs/referencia-cli.md no tiene un apartado «### \`<orden>\`» para: ${sin.join(", ")} (están en cli/index.js)`);
  });

  test("«No está en la ayuda» está en el apartado de cada orden que `fragua help` no lista, y solo en esos", () => {
    const errores = [];
    for (const o of ORDENES) {
      const enLaAyuda = new RegExp(`^\\s+fragua ${o}\\b`, "m").test(AYUDA);
      const a = apartado(o);
      if (!a) continue;
      const lo_dice = /no está en la ayuda/i.test(a.texto);
      if (!enLaAyuda && !lo_dice) errores.push(`docs/referencia-cli.md:${a.linea}: el apartado de \`${o}\` no dice que no está en la ayuda, y \`fragua help\` no lo lista`);
      // En sentido contrario solo cuenta la presentación de la orden (su primer párrafo): más abajo la frase habla de una opción
      const presentacion = a.texto.split("\n").slice(1).join("\n").trim().split(/\n\s*\n/)[0] ?? "";
      if (enLaAyuda && /no está en la ayuda/i.test(presentacion)) errores.push(`docs/referencia-cli.md:${a.linea}: el apartado de \`${o}\` dice que no está en la ayuda, y \`fragua help\` sí lo lista`);
    }
    sinErrores(errores, "La ayuda y la referencia no coinciden:");
  });

  test("toda orden `fragua <x>` citada en un documento existe", () => {
    const validas = new Set([...ORDENES, "help", "ayuda"]);
    const errores = [];
    let enBloque = false;
    for (const l of LINEAS) {
      if (/^\s*```/.test(l.texto)) { enBloque = !enBloque; continue; }
      const trozos = enBloque ? [l.texto.replace(/^\s*(\$|>|PS>)\s*/, "")] : [...l.texto.matchAll(/`([^`]+)`/g)].map((m) => m[1]);
      for (const t of trozos) {
        const m = /^(?:npx\s+(?:-p\s+\S+\s+)?)?fragua\s+([a-z][a-z-]*)\b/.exec(t.trim());
        if (m && !validas.has(m[1])) errores.push(`${cita(l)}: cita \`fragua ${m[1]}\`, que no es una orden de cli/index.js: ${resumen(l.texto)}`);
      }
    }
    sinErrores(errores, "Órdenes citadas que no existen:");
  });

  test("las órdenes retiradas `forge` y `sdd-es` no se presentan como vigentes", () => {
    const errores = [];
    const retirada = /retir|antes|antig|ya no|anterior|reemplaz|sustitu|cambia|hist[óo]ric|heredad|legacy|deprecad|alias|no existe|ya no se instala/i;
    for (const l of LINEAS) {
      if (l.archivo === ".sdd/memoria/constitucion.md") continue; // solo la enmienda el dueño (ADR-61): se informa aparte, no se contrasta
      for (const m of l.texto.matchAll(new RegExp(`\`(forge|sdd-es)\\s+(${ORDENES.join("|")})\\b`, "g"))) {
        if (!retirada.test(l.texto)) errores.push(`${cita(l)}: usa \`${m[1]} ${m[2]}\` sin decir que la orden está retirada (package.json solo instala ${Object.keys(JSON.parse(leer("package.json")).bin).join(", ")}): ${resumen(l.texto)}`);
      }
    }
    sinErrores(errores, "Órdenes retiradas presentadas como vigentes:");
  });
});

// ─── 3b. Plantillas de incidencia ──────────────────────────────────────────────────────────────────────────────────────

describe("plantillas de incidencia (.github/ISSUE_TEMPLATE)", () => {
  const dir = join(RAIZ, ".github", "ISSUE_TEMPLATE");
  const archivos = readdirSync(dir).filter((f) => f.endsWith(".md"));
  /** Nombre que GitHub muestra, de la cabecera `name:` de cada plantilla. */
  const NOMBRES = new Map(archivos.map((f) => [/^name:\s*(.+)$/m.exec(readFileSync(join(dir, f), "utf8"))?.[1].trim() ?? "", f]));

  test("toda plantilla tiene nombre", () => assert.ok(archivos.length > 0 && !NOMBRES.has(""), archivos.join(", ")));

  test("toda plantilla citada por su nombre («Reporte de fallo», «Propuesta de mejora»...) existe", () => {
    const errores = [];
    for (const l of LINEAS) {
      if (!/plantilla/i.test(l.texto)) continue;
      for (const m of l.texto.matchAll(/«((?:Reporte|Propuesta|Review|Opinión|Pregunta)[^»]{0,40})»/g)) {
        if (!NOMBRES.has(m[1])) errores.push(`${cita(l)}: cita la plantilla «${m[1]}» y las que hay son ${[...NOMBRES.keys()].map((n) => `«${n}»`).join(", ")}: ${resumen(l.texto, m.index)}`);
      }
    }
    sinErrores(errores, "Plantillas de incidencia citadas que no existen:");
  });

  test("todo enlace `issues/new?template=<archivo>` apunta a una plantilla que existe", () => {
    const errores = [];
    for (const l of LINEAS) {
      for (const m of l.texto.matchAll(/issues\/new\?template=([\w.-]+)/g)) {
        if (!archivos.includes(m[1])) errores.push(`${cita(l)}: enlaza la plantilla ${m[1]} y hay ${archivos.join(", ")}`);
      }
    }
    sinErrores(errores, "Enlaces a plantillas que no existen:");
  });
});

// ─── 4. fragua guardian ───────────────────────────────────────────────────────────────────────────────────────────────

describe("fragua guardian", () => {
  const codigo = leer("cli/comandos/guardian.js");
  const cuerpo = codigo.slice(codigo.indexOf("export function cmdGuardian"), codigo.indexOf("async function cmdProbar"));
  const SUBORDENES = [...new Set([...cuerpo.matchAll(/args\[0\]\s*(?:===|!==)\s*"([a-z]+)"/g)].map((m) => m[1]))];

  test("se leyeron las subórdenes del código", () => assert.ok(SUBORDENES.includes("evaluar") && SUBORDENES.includes("probar"), SUBORDENES.join(",")));

  test("el apartado de `guardian` de la referencia cita cada suborden", () => {
    const a = apartado("guardian");
    assert.ok(a, "falta el apartado de guardian en docs/referencia-cli.md");
    const faltan = SUBORDENES.filter((s) => !new RegExp(`fragua guardian ${s}\\b`).test(a.texto));
    assert.deepEqual(faltan, [], `docs/referencia-cli.md:${a.linea}: el apartado de guardian no cita \`fragua guardian ${faltan.join("`, `fragua guardian ")}\` (existen en cli/comandos/guardian.js)`);
  });

  test("ningún documento cita una suborden de guardian que no existe", () => {
    const errores = [];
    for (const l of LINEAS) {
      for (const m of l.texto.matchAll(/\bfragua guardian ([a-z]+)\b/g)) {
        if (!SUBORDENES.includes(m[1])) errores.push(`${cita(l)}: cita \`fragua guardian ${m[1]}\`; las subórdenes son ${SUBORDENES.join(", ")}: ${resumen(l.texto, m.index)}`);
      }
    }
    sinErrores(errores, "Subórdenes de guardian inexistentes:");
  });

  test("los anfitriones de `guardian probar` son los que el código admite", () => {
    const esperado = [...ANFITRIONES_PROBABLES].sort().join("|");
    const errores = [];
    for (const l of LINEAS) {
      for (const m of l.texto.matchAll(/guardian probar[^\n`]*?--anfitrion\s+<?([a-z]+(?:\|[a-z]+)+)>?/g)) {
        if ([...m[1].split("|")].sort().join("|") !== esperado) errores.push(`${cita(l)}: lista «${m[1]}» y core/instalacion/prueba-guardian.js admite ${[...ANFITRIONES_PROBABLES].join("|")}`);
      }
    }
    sinErrores(errores, "Anfitriones de `guardian probar` desfasados:");
  });
});

// ─── 5. Dependencias de ejecución ─────────────────────────────────────────────────────────────────────────────────────

describe("dependencias de ejecución", () => {
  const pkg = JSON.parse(leer("package.json"));
  const obligatorias = Object.keys(pkg.dependencies ?? {});
  const opcionales = Object.keys(pkg.optionalDependencies ?? {});
  const total = obligatorias.length + opcionales.length;

  test("package.json declara dependencias de ejecución (si no, esta comprobación sobra)", () => assert.ok(total > 0));

  test("ninguna frase dice que no hay dependencias de ejecución mientras package.json las declara", () => {
    const errores = [];
    const no = "(?:no tiene[n]?|sin|cero|ninguna|libre de|no hay|no usa|no requiere)";
    const de = "(?:de ejecución|de runtime|de npm|obligatorias|de terceros|externas|de producción|en tiempo de ejecución)";
    const re = new RegExp(`${no}\\s+(?:ninguna\\s+)?dependencias\\s+${de}(?:\\s+obligatorias)?|\\b(?:zero|no)\\s+(?:runtime\\s+|production\\s+|external\\s+)?dependencies\\b|dependency-free`, "gi");
    for (const l of LINEAS) {
      for (const m of l.texto.matchAll(re)) {
        if (/nuevas|new dependenc|no aprobadas|innecesarias|a ejecuci[óo]n/i.test(resumen(l.texto, /** @type {number} */ (m.index), 60))) continue;
        errores.push(`${cita(l)}: dice «${m[0]}» y package.json declara dependencias (${obligatorias.join(", ") || "ninguna obligatoria"}${opcionales.length ? `; opcionales: ${opcionales.join(", ")}` : ""}): ${resumen(l.texto, /** @type {number} */ (m.index))}`);
      }
    }
    sinErrores(errores, "Frases de «sin dependencias» que package.json desmiente:");
  });

  test("todo recuento de dependencias de ejecución es el de package.json", () => {
    const errores = [];
    const re = new RegExp(`\\b(${NUMERO})\\s+(?:dependencias|paquetes)\\s+(?:de ejecución|de npm|de runtime)`, "gi");
    for (const l of LINEAS) {
      for (const m of l.texto.matchAll(re)) {
        const n = aNumero(m[1]);
        if (n !== total && n !== obligatorias.length) errores.push(`${cita(l)}: dice «${m[0]}» y package.json declara ${obligatorias.length} obligatoria(s) y ${opcionales.length} opcional(es): ${resumen(l.texto, /** @type {number} */ (m.index))}`);
      }
    }
    sinErrores(errores, "Recuentos de dependencias desfasados:");
  });

  test("toda dependencia presentada como «(obligatoria)» u «(opcional)» lo es en package.json", () => {
    const errores = [];
    for (const l of LINEAS) {
      for (const m of l.texto.matchAll(/`?(@?[a-z][\w./-]*)`?\s*\((obligatoria|opcional)\b/gi)) {
        const esObligatoria = obligatorias.includes(m[1]);
        const esOpcional = opcionales.includes(m[1]);
        if (!esObligatoria && !esOpcional) continue;
        if ((m[2].toLowerCase() === "obligatoria") !== esObligatoria) errores.push(`${cita(l)}: presenta \`${m[1]}\` como ${m[2]} y en package.json es ${esObligatoria ? "obligatoria" : "opcional"}`);
      }
    }
    sinErrores(errores, "Dependencias mal clasificadas:");
  });
});

// ─── 6. Lo que instala `init` ──────────────────────────────────────────────────────────────────────────────────────────

describe("lo que instala `fragua init` sin opciones (perfil esencial)", () => {
  const EN_LETRAS = /** @type {Record<number, string>} */ ({ 6: "seis", 9: "nueve" });
  const todosLosComandos = new Set(nombres("commands").map((f) => f.replace(/\.md$/, "")));

  test("las listas de comandos «del perfil esencial» o «por defecto» son las del perfil", () => {
    const esperado = [...(ESENCIAL.comandos ?? [])].sort().join(", ");
    const errores = [];
    for (const l of LINEAS) {
      for (const frase of l.texto.split(/\.\s+(?=[A-ZÁÉÍÓÚ¿¡])/)) {
        if (!/esencial|por defecto/i.test(frase) || HISTORIA.test(frase)) continue;
        const nombresDichos = [...new Set([...frase.matchAll(/`\/?((?:forge|sdd\.[a-z-]+))`/g)].map((m) => m[1]))].filter((n) => todosLosComandos.has(n));
        if (nombresDichos.length < 4) continue;
        if (nombresDichos.sort().join(", ") !== esperado) errores.push(`${cita(l)}: lista ${nombresDichos.join(", ")} como lo que instala el perfil esencial y core/instalacion/perfiles.js instala ${esperado}`);
      }
    }
    sinErrores(errores, "Lista de comandos de la instalación por defecto desfasada:");
  });

  test("«N comandos/agentes/skills» de una frase sobre el perfil esencial son los del perfil", () => {
    const familias = /** @type {Array<[string, number|undefined]>} */ ([["comandos", ESENCIAL.comandos?.length], ["agentes", ESENCIAL.agentes?.length], ["skills", ESENCIAL.skills?.length]]);
    const errores = [];
    for (const l of LINEAS) {
      if (!/perfil `?esencial|instalaci[óo]n por defecto|`?fragua init`? sin opciones|sin opciones, `?fragua init/i.test(l.texto) || HISTORIA.test(l.texto)) continue;
      for (const [fam, n] of familias) {
        for (const m of l.texto.matchAll(new RegExp(`\\b(${NUMERO})\\s+${fam}\\b(\\s+(?:activos|que|en el menú))?`, "gi"))) {
          const dicho = aNumero(m[1]);
          // «Para todo (38 comandos, 14 agentes...)»: los totales de `completo` van en la misma línea y los respalda la comprobación 2
          if (dicho === (fam === "comandos" ? COMANDOS : fam === "agentes" ? AGENTES : SKILLS)) continue;
          if (dicho !== n) errores.push(`${cita(l)}: dice «${m[0].trim()}» junto al perfil esencial, que instala ${n} ${fam}${n && EN_LETRAS[n] ? ` («${EN_LETRAS[n]}»)` : ""} (core/instalacion/perfiles.js): ${resumen(l.texto, /** @type {number} */ (m.index))}`);
        }
      }
    }
    sinErrores(errores, "Cifras del perfil esencial desfasadas:");
  });

  test("el perfil esencial solo instala comandos, agentes y skills que existen", () => {
    const faltan = [
      ...(ESENCIAL.comandos ?? []).filter((c) => !todosLosComandos.has(c)).map((c) => `commands/${c}.md`),
      ...(ESENCIAL.agentes ?? []).filter((a) => !existsSync(join(RAIZ, "agents", `${a}.md`))).map((a) => `agents/${a}.md`),
      ...(ESENCIAL.skills ?? []).filter((s) => !existsSync(join(RAIZ, "skills", s, "SKILL.md")) && !existsSync(join(RAIZ, "skills", `${s}.md`))).map((s) => `skills/${s}`),
    ];
    assert.deepEqual(faltan, []);
  });
});

// ─── 7. Códigos de salida ──────────────────────────────────────────────────────────────────────────────────────────────

describe("códigos de salida", () => {
  const seccion = (() => {
    const i = REFERENCIA.indexOf("\n## Códigos de salida");
    const f = REFERENCIA.indexOf("\n## ", i + 5);
    return { desde: REFERENCIA.slice(0, i).split("\n").length, texto: REFERENCIA.slice(i, f) };
  })();
  /** Fila de la tabla por código. */
  const FILAS = new Map([...seccion.texto.matchAll(/^\| (\d+) \| (.*)$/gm)].map((m) => [Number(m[1]), { linea: REFERENCIA.slice(0, REFERENCIA.indexOf(m[0])).split("\n").length, texto: m[2] }]));
  const DEL_CODIGO = new Set([...Object.values(SALIDA), SALIDA_SIN_HERRAMIENTAS, ...Object.values(CODIGOS), ...Object.values(CODIGOS_SALIDA_MODO)]);

  test("se leyó la tabla de códigos de salida", () => assert.ok(FILAS.size >= 8, `filas: ${[...FILAS.keys()].join(",")}`));

  test("todo código que el motor puede devolver tiene su fila", () => {
    const faltan = [...DEL_CODIGO].filter((c) => !FILAS.has(c)).sort((a, b) => a - b);
    assert.deepEqual(faltan, [], `docs/referencia-cli.md:${seccion.desde}: la tabla de códigos de salida no tiene fila para ${faltan.join(", ")} (core/engine-cli.js SALIDA, core/verificar/resultado.js CODIGOS, core/modos/tabla.js CODIGOS_SALIDA_MODO)`);
  });

  test("toda fila de la tabla es un código que el código devuelve", () => {
    // El 2 lo fijan las órdenes de uso incorrecto (siguiente prueba); los demás tienen que salir de las tablas del código
    const sobran = [...FILAS].filter(([c]) => c !== 2 && !DEL_CODIGO.has(c)).map(([c, f]) => `docs/referencia-cli.md:${f.linea}: documenta el código ${c}, que ninguna tabla del código define`);
    sinErrores(sobran, "Códigos documentados que no existen:");
  });

  test("la fila del código 2 nombra exactamente las órdenes que lo devuelven", () => {
    const fuentes = [["cli/index.js", INDEX], ...["comprobar-sitio", "guardian", "mapear-ir"].map((o) => [`cli/comandos/${o}.js`, leer(`cli/comandos/${o}.js`)]), ["cli/integraciones.js", leer("cli/integraciones.js")]];
    const devuelven = new Set();
    for (const [archivo, src] of fuentes) {
      const lineas = src.split("\n");
      lineas.forEach((t, i) => {
        if (!/return 2\b|exit\(2\)|exitCode = 2|\? 2 :|\? 0 : informe\.\S+ \? 2/.test(t)) return;
        if (archivo === "cli/index.js") {
          for (let j = i; j >= 0; j--) { const c = /^ {4}case "([a-z][a-z-]*)"/.exec(lineas[j]); if (c) { devuelven.add(c[1]); break; } }
        } else devuelven.add(archivo === "cli/integraciones.js" ? "integraciones" : /comandos\/([a-z-]+)\.js/.exec(archivo)?.[1]);
      });
    }
    const fila = FILAS.get(2);
    assert.ok(fila, "la tabla no tiene fila para el 2");
    const dichas = new Set([...fila.texto.matchAll(/`([a-z][a-z-]*)`/g)].map((m) => m[1]).filter((o) => ORDENES.includes(o)));
    const faltan = [...devuelven].filter((o) => !dichas.has(o)).sort();
    const sobran = [...dichas].filter((o) => !devuelven.has(o)).sort();
    assert.deepEqual({ faltan, sobran }, { faltan: [], sobran: [] }, `docs/referencia-cli.md:${fila.linea}: la fila del 2 ${faltan.length ? `no nombra ${faltan.join(", ")} (devuelven 2 en el código)` : ""}${sobran.length ? ` nombra ${sobran.join(", ")} (no devuelven 2)` : ""}`);
  });
});

// ─── La propia prueba ─────────────────────────────────────────────────────────────────────────────────────────────────

describe("alcance de la prueba", () => {
  test("lee documentos de verdad y no se queda sin los principales", () => {
    for (const r of ["README.md", "docs/referencia-cli.md", "docs/GLOSARIO.md", "docs/SEGURIDAD-AGENTICA.md", "docs/ciclo-verificado.md"]) assert.ok(todos.includes(r), `${r} no entra en el alcance`);
    assert.ok(LINEAS.length > 5000, `solo ${LINEAS.length} líneas`);
  });

  test("lo que se deja fuera, se deja por una declaración que existe", () => {
    for (const e of EXENTOS_DECLARADOS) {
      if (CARPETAS_APARTADAS.includes(e.prefijo)) continue; // ya no viaja (docs/no-publicables.txt): no hace falta eximirla
      const algunDocumento = todos.some((t) => t.startsWith(e.prefijo));
      assert.ok(algunDocumento, `${e.prefijo} ya no existe: quita su exención`);
      const declarado = e.archivo === null
        ? todos.filter((t) => t.startsWith(e.prefijo)).every((t) => e.frase.test(leer(t).split("\n").slice(0, 8).join("\n")))
        : e.frase.test(leer(e.archivo));
      assert.ok(declarado, `${e.prefijo}: ya no se declara instantánea fechada, así que vuelve a contrastarse (quita su exención de EXENTOS_DECLARADOS)`);
    }
    // En la copia pública faltan las carpetas de docs/no-publicables.txt por diseño; las demás deben existir siempre.
    const noPublicables = leer("docs/no-publicables.txt").split(/\r?\n/).map((l) => l.trim());
    for (const c of CARPETAS_APARTADAS) {
      if (noPublicables.includes(c) && !existsSync(join(RAIZ, c))) continue;
      assert.ok(existsSync(join(RAIZ, c)) && statSync(join(RAIZ, c)).isDirectory(), `docs/no-publicables.txt aparta ${c}, que no existe`);
    }
  });
});
