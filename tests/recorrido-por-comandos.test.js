// @ts-check
/**
 * Spec 2026-12-04-recorrido-por-comandos-sin-atascos: de la idea a las tareas se llega haciendo solo lo que las órdenes de
 * la metodología mandan. Se ejecutan los bloques de terminal tal como están escritos en `commands/`, en un proyecto
 * temporal, con la CLI real y con el guardián real juzgando antes cada orden y cada escritura. Lo único que no sale de un
 * comando es lo que hace la persona: aprobar la especificación.
 */
import "./helpers-sin-residuos.js";
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join, relative, sep } from "node:path";

import { ROOT, bloquesBash, buscarBash, ejecutarTexto, entornoFalso, fraguaReal } from "./ayudas/guiones-falsos.js";
import { hashDeArchivo, registrarAprobacion, specDeEstado } from "../core/aprobaciones-identidad.js";

const CLI = join(ROOT, "cli", "index.js");
const HOOK = join(ROOT, "guardian", "pre-tool-guard.js");
const bash = buscarBash();
const sinBash = bash ? false : "no hay un bash utilizable en este equipo";
const leer = (/** @type {string} */ r) => readFileSync(join(ROOT, r), "utf8").replace(/\r\n/g, "\n");

const ID = "2026-12-04-lista-de-gastos";
const OTRA = "2026-12-05-categorias-de-gasto";
const CARPETA = `.sdd/especificaciones/${ID}`;
const PLAN = "---\nspec_id: x\n---\n\n# Plan Técnico\n\n## 1. Resumen Ejecutivo\n\nUn módulo `src/gastos.js` que suma los gastos de un mes.\n";

/** El texto de un apartado de un comando: desde su título hasta el siguiente del mismo nivel o superior. */
function apartado(/** @type {string} */ archivo, /** @type {RegExp} */ titulo) {
  const lineas = leer(archivo).split("\n");
  let enBloque = false, nivel = 0;
  /** @type {string[]} */ const salida = [];
  for (const l of lineas) {
    if (l.startsWith("```")) enBloque = !enBloque;
    const m = enBloque ? null : /^(#+)\s/.exec(l);
    if (nivel === 0) { if (m && titulo.test(l)) nivel = m[1].length; continue; }
    if (m && m[1].length <= nivel) break;
    salida.push(l);
  }
  assert.ok(nivel > 0, `${archivo} no tiene el apartado ${titulo}`);
  return salida.join("\n");
}

/** Los bloques de terminal que manda un apartado, con los huecos rellenos como los rellena el asistente. */
function mandado(/** @type {string} */ archivo, /** @type {RegExp} */ titulo, id = ID) {
  const b = bloquesBash(apartado(archivo, titulo)).map((x) => x.replaceAll("{ID}", id).replaceAll("{FECHA}", "2026-12-04"));
  assert.ok(b.length > 0, `${archivo} ${titulo}: el apartado no manda ningún bloque de terminal`);
  return b;
}

function proyecto() {
  const e = entornoFalso({ falsos: { fragua: fraguaReal() } });
  const home = String(e.env.HOME);
  /** @type {NodeJS.ProcessEnv} */
  const env = { ...e.env, FRAGUA_HOME: home, FORGE_HOME: home, LOCALAPPDATA: home, NO_COLOR: "1", CLAUDE_PROJECT_DIR: e.proyecto };
  for (const k of ["FRAGUA_EDITAR_GUARDIAN", "FORGE_EDITAR_GUARDIAN", "CLAUDE_AGENT_NAME", "FRAGUA_AGENTE", "FORGE_AGENTE", "NODE_TEST_CONTEXT", "FORCE_COLOR"]) delete env[k];
  Object.assign(e.env, env);
  for (const k of Object.keys(e.env)) if (!(k in env)) delete (/** @type {any} */ (e.env))[k];
  e.escribir("package.json", '{ "name": "recorrido", "type": "module" }\n');
  mkdirSync(join(e.proyecto, ".sdd"));

  const guardian = (/** @type {string} */ herramienta, /** @type {Record<string, unknown>} */ entrada) => {
    const r = spawnSync(process.execPath, [HOOK], { cwd: e.proyecto, env, input: JSON.stringify({ tool_name: herramienta, tool_input: entrada }), encoding: "utf8", timeout: 60_000 });
    assert.equal(r.status, 0, `el guardián detuvo ${herramienta} ${JSON.stringify(entrada).slice(0, 300)}\n${r.stderr}`);
  };
  /** Un bloque que el comando manda ejecutar: lo juzga el guardián y se ejecuta. */
  const correr = (/** @type {string} */ bloque) => {
    guardian("Bash", { command: bloque });
    return ejecutarTexto(String(bash), e, bloque);
  };
  const correrBien = (/** @type {string[]} */ ...bloques) => {
    for (const b of bloques) { const r = correr(b); assert.equal(r.codigo, 0, `${b}\n${r.salida}`); }
  };
  /** Un archivo que el asistente escribe con su herramienta de escritura. */
  const escribe = (/** @type {string} */ ruta, /** @type {string} */ contenido) => {
    guardian("Write", { file_path: join(e.proyecto, ruta), content: contenido });
    e.escribir(ruta, contenido);
  };
  const estado = () => JSON.parse(readFileSync(join(e.proyecto, ".sdd", "estado.json"), "utf8"));
  const fragua = (/** @type {string[]} */ ...args) => {
    const r = spawnSync(process.execPath, [CLI, ...args], { cwd: e.proyecto, env, encoding: "utf8", input: "", timeout: 60_000 });
    return { codigo: r.status, salida: `${r.stdout ?? ""}\n${r.stderr ?? ""}` };
  };
  /** Lo que deja `fragua aprobar spec` cuando la persona lo ejecuta en su terminal y teclea el código. */
  const apruebaLaPersona = () => {
    const actual = estado();
    const { ruta, id } = specDeEstado(e.proyecto, actual);
    registrarAprobacion(e.proyecto, { tipo: "spec", id, artefacto: relative(e.proyecto, ruta).split(sep).join("/"), sha256: String(hashDeArchivo(e.proyecto, ruta)), quien: { email: "persona@example.invalid", nombre: "Persona", usuarioSO: "persona" } }, { env });
    writeFileSync(join(e.proyecto, ".sdd", "estado.json"), JSON.stringify({ ...actual, spec_aprobado: true }, null, 2));
  };
  return { e, env, correr, correrBien, escribe, estado, fragua, apruebaLaPersona, guardian };
}

/** De la especificación a las tareas, solo con lo que mandan los comandos. */
function deLaSpecALasTareas(/** @type {ReturnType<typeof proyecto>} */ p, id = ID) {
  const carpeta = `.sdd/especificaciones/${id}`;
  // Lo previo de especificar deja, entre otras cosas, la constitución provisional que leen las órdenes siguientes
  p.correrBien(...mandado("commands/sdd.especificar.md", /VERIFICACIONES PRE-EJECUCIÓN/, id));
  p.escribe(`${carpeta}/spec.md`, "---\nid: x\nestado: borrador\n---\n\n# Especificación: lista de gastos\n\n## 2. Objetivo\n\nSaber cuánto se gasta al mes.\n");
  p.correrBien(...mandado("commands/sdd.especificar.md", /PASO 7/, id));
  assert.equal(p.estado().especificacion_activa, id);

  // Planificar empieza pidiendo la etapa: sin la aprobación se niega y dice qué tiene que hacer la persona
  const antes = mandado("commands/sdd.planificar.md", /VERIFICACIONES PRE-EJECUCIÓN/, id);
  const negado = p.correr(antes.join("\n"));
  assert.notEqual(negado.codigo, 0, negado.salida);
  assert.match(negado.salida, /fragua aprobar spec/);
  p.apruebaLaPersona();
  p.correrBien(antes.join("\n"));
  assert.equal(p.estado().pipeline_step, "plan");

  // Sin plan escrito no hay tareas
  const sinPlan = p.fragua("step", "tasks");
  assert.notEqual(sinPlan.codigo, 0, sinPlan.salida);
  assert.match(sinPlan.salida, /plan\.md/);

  p.escribe(`${carpeta}/plan.md`, PLAN);
  p.correrBien(...mandado("commands/sdd.planificar.md", /PASO 9/, id));

  p.correrBien(...mandado("commands/sdd.tareas.md", /PASO 1 /, id));
  p.escribe(`${carpeta}/tareas.md`, "# Tareas\n\n- [ ] T001 sumar los gastos del mes\n");
  p.correrBien(...mandado("commands/sdd.tareas.md", /PASO 7/, id));

  const fin = p.estado();
  assert.equal(fin.pipeline_step, "tasks");
  assert.equal(fin.plan_activo, `${carpeta}/plan.md`);
  assert.equal(fin.tareas_generadas, true);
  assert.equal(fin.avances_forzados, undefined, "nada se forzó");
}

describe("de la idea a las tareas con las órdenes de la metodología (CA-003-01)", { skip: sinBash }, () => {
  test("idea, especificación, plan y tareas, sin editar el estado a mano", () => {
    const p = proyecto();
    // /sdd.descubrir anota en qué fase está: el estado todavía no existe y el asistente lo escribe
    const fase = /```json\n(\{\n\s*"fase_actual": "descubrimiento"[\s\S]*?\})\n```/.exec(leer("commands/sdd.descubrir.md"));
    assert.ok(fase);
    p.escribe(".sdd/estado.json", fase[1].replaceAll("{FECHA}", "2026-12-04"));
    deLaSpecALasTareas(p);
  });

  test("con la idea interpretada y el diseño, etapa por etapa (CA-002-04, CA-002-05)", () => {
    const p = proyecto();
    p.escribe(".sdd/ir-pendiente.json", '{ "id": "ir-1", "confidence": 0.9, "product": { "name": "Gastos" } }\n');
    p.correrBien(...mandado("commands/sdd.interpretar.md", /PASO 3/));
    assert.equal(p.estado().ir_generado, true);
    for (const paso of ["discovery", "ir", "design"]) p.correrBien(`fragua step ${paso}`);

    p.escribe(".sdd/product-design.json", '{ "stack": { "summary": "Node" } }\n');
    p.correrBien(...mandado("commands/sdd.diseñar.md", /PASO 7/));
    assert.equal(p.estado().product_design_aprobado, false, "generar el diseño no lo aprueba");
    assert.equal(p.estado().product_design_generado, true);
    const pendiente = p.fragua("step", "spec");
    assert.notEqual(pendiente.codigo, 0, pendiente.salida);

    // La persona pide la confirmación
    p.correrBien(...mandado("commands/sdd.diseñar.md", /\/sdd\.diseñar confirmar/));
    assert.equal(p.estado().product_design_aprobado, true);
    p.correrBien("fragua step spec");
    deLaSpecALasTareas(p);
  });

  test("y la segunda especificación llega a las tareas con las mismas órdenes (spec 2026-12-04-segunda-especificacion, CA-004-01)", () => {
    const p = proyecto();
    p.escribe(".sdd/estado.json", JSON.stringify({ fase_actual: "descubrimiento" }));
    deLaSpecALasTareas(p);
    // Misma secuencia de órdenes. La aprobación de la primera sigue anotada en el estado y no vale para esta
    deLaSpecALasTareas(p, OTRA);
    assert.equal(p.estado().spec_del_ciclo, OTRA);
    assert.ok(p.estado().ciclo_desde);
  });
});

describe("sin plan escrito no se pasa a las tareas (CA-001)", () => {
  /** @param {Record<string, unknown>} [extra] */
  function enPlan(extra = {}) {
    const p = proyecto();
    p.e.escribir(`${CARPETA}/spec.md`, "# Especificación\n\nAlgo que hacer.\n");
    p.e.escribir(".sdd/estado.json", JSON.stringify({ pipeline_step: "plan", especificacion_activa: ID, spec_aprobado: true, ...extra }));
    return p;
  }
  const rechaza = (/** @type {ReturnType<typeof proyecto>} */ p) => {
    const r = p.fragua("step", "tasks");
    assert.notEqual(r.codigo, 0, r.salida);
    assert.match(r.salida, /plan/i);
    assert.equal(p.estado().pipeline_step, "plan");
    return r.salida;
  };

  test("CA-001-01: con el plan escrito avanza y lo deja anotado", () => {
    const p = enPlan();
    p.e.escribir(`${CARPETA}/plan.md`, PLAN);
    const r = p.fragua("step", "tasks");
    assert.equal(r.codigo, 0, r.salida);
    assert.equal(p.estado().plan_activo, `${CARPETA}/plan.md`);
  });

  test("CA-001-02: sin plan.md no avanza, aunque el estado declare un plan", () => {
    assert.match(rechaza(enPlan()), /plan\.md/);
    rechaza(enPlan({ plan_activo: "cualquiera" }));
    const p = enPlan({ plan_activo: "otro.md" });
    p.e.escribir("otro.md", PLAN);
    rechaza(p);
  });

  for (const [nombre, texto] of [
    ["vacío", ""],
    ["solo títulos", "# Plan\n\n## 1. Resumen\n\n## 2. Enfoque\n"],
    ["la plantilla sin rellenar", "---\nspec_id: x\n---\n\n# Plan Técnico: [TÍTULO_SPEC]\n\n## 1. Resumen\n\n[3-5 frases. Qué se va a construir.]\n\n<!-- pendiente -->\n"],
  ]) {
    test(`CA-001-02: un plan ${nombre} no cuenta`, () => {
      const p = enPlan();
      p.e.escribir(`${CARPETA}/plan.md`, texto);
      rechaza(p);
    });
  }

  test("CA-001-02: una especificación activa que apunta fuera de su carpeta no vale", () => {
    const p = enPlan({ especificacion_activa: "../../fuera" });
    p.e.escribir("fuera/plan.md", PLAN);
    rechaza(p);
  });

  test("CA-001-03: fragua validate dice lo mismo que el avance", () => {
    const p = enPlan();
    const sin = p.fragua("validate");
    assert.notEqual(sin.codigo, 0, sin.salida);
    assert.match(sin.salida, /plan\.md/);
    p.e.escribir(`${CARPETA}/plan.md`, PLAN);
    const con = p.fragua("validate");
    assert.equal(con.codigo, 0, con.salida);
  });

  test("CA-001-04: la demostración no escribe el plan en el estado", () => {
    assert.doesNotMatch(leer("scripts/demostracion.mjs"), /plan_activo/);
  });
});

describe("lo que las órdenes dicen (CA-002)", () => {
  /** @param {string} d @returns {string[]} */
  const markdown = (d) => readdirSync(join(ROOT, d), { recursive: true, withFileTypes: true })
    .filter((x) => x.isFile() && x.name.endsWith(".md"))
    .map((x) => relative(ROOT, join(x.parentPath ?? dirname(d), x.name)).split(sep).join("/"));

  test("CA-002-01: ninguna orden ni skill manda escribir la etapa o la aprobación en estado.json", () => {
    const malos = [];
    const archivos = [...markdown("commands"), ...markdown("skills")];
    for (const f of archivos) {
      const t = leer(f);
      // Cercas emparejadas por línea: la de cierre no abre el bloque siguiente
      for (const m of t.matchAll(/^```[^\n]*\n([\s\S]*?)^```[ \t]*$/gm)) {
        // Solo los bloques que el texto de alrededor presenta como escritura del estado del proyecto
        const cerca = t.slice(Math.max(0, (m.index ?? 0) - 300), m.index) + m[1];
        if (!/estado\.json|[Ee]stado global/.test(cerca) || !/Actualiza|Registrar|writeFileSync/.test(cerca)) continue;
        if (/^\s*"(pipeline_step|spec_aprobado)"\s*:|\.(pipeline_step|spec_aprobado)\s*=[^=]|\b(pipeline_step|spec_aprobado)\s*:\s*['"t]/m.test(m[1])) malos.push(`${f}: ${m[1].slice(0, 80)}`);
      }
    }
    assert.ok(archivos.length > 40, "no se han leído las órdenes y las skills");
    assert.deepEqual(malos, []);
  });

  for (const f of ["commands/forge.md", "commands/sdd.especificar.md", "commands/sdd.planificar.md"]) {
    test(`CA-002-02: ${f} nombra fragua aprobar spec y dice que la ejecuta la persona`, () => {
      const parrafos = leer(f).split(/\n\s*\n/).filter((x) => x.includes("fragua aprobar spec"));
      assert.ok(parrafos.length > 0, "no la nombra");
      assert.ok(parrafos.some((x) => /persona/i.test(x) && /(nunca|no) la ejecut/i.test(x)), parrafos.join("\n---\n"));
    });
  }

  test("CA-002-04: solo el apartado de confirmar anota el diseño como aprobado, y dice que no es una firma", () => {
    const t = leer("commands/sdd.diseñar.md");
    assert.equal([...t.matchAll(/product_design_aprobado\s*=\s*true/g)].length, 1);
    const confirmar = apartado("commands/sdd.diseñar.md", /\/sdd\.diseñar confirmar/);
    assert.match(confirmar, /product_design_aprobado\s*=\s*true/);
    assert.match(confirmar, /no (es una firma|firma nada)/i);
    assert.match(confirmar, /persona/i);
  });

  test("las órdenes que se ejecutan en estas pruebas existen en el proyecto", () => {
    assert.ok(existsSync(HOOK) && existsSync(CLI));
  });
});
