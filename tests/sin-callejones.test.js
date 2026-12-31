// @ts-check
/**
 * Mejora 1 (informe 802): ningún mensaje de siguiente paso lleva a un callejón. Tras firmar no se manda repetir el plan,
 * quien quiere una página no recibe el recorrido de programador, y los textos dicen lo que el código hace.
 */
import "./helpers-sin-residuos.js";
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { PassThrough } from "node:stream";
import { fileURLToPath, pathToFileURL } from "node:url";

import * as aprobar from "../cli/comandos/aprobar.js";
import * as via from "../cli/comandos/preguntar-via.js";
import { estadoCambio } from "../core/estado-local.js";
import { entornoLimpio } from "./helpers-referencia-instalacion.js";
import { aprobarSpecDePrueba, usarHomeDePrueba } from "./helpers-spec-aprobada.js";

usarHomeDePrueba();
const { siguienteTrasFirmar } = aprobar;
const { hojaDePagina, preguntarTipo, preguntarViaYGuiar } = via;
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CLI = join(ROOT, "cli", "index.js");
const leer = (/** @type {string} */ r) => readFileSync(join(ROOT, r), "utf8").replace(/\r\n/g, "\n");
const temporal = () => realpathSync(mkdtempSync(join(tmpdir(), "fragua-callejon-")));

const SPEC = "---\nid: s1\n---\n\n# spec\n\nSumar dos números.\n";
const PLAN = "# Plan\n\nUn módulo con la suma.\n";
const TAREAS = "# Tareas\n\n## T001: Sumar\n\nEscribir la suma.\n";

/** @param {{ plan?: boolean, tareas?: boolean, ruta?: string, estado?: Record<string, any> }} [o] */
function proyecto(o = {}) {
  const d = temporal();
  const s1 = join(d, ".sdd", "especificaciones", "s1");
  mkdirSync(s1, { recursive: true });
  writeFileSync(join(d, ".sdd", "estado.json"), JSON.stringify({ pipeline_step: "spec", especificacion_activa: "s1", ...o.estado }));
  writeFileSync(join(d, ".sdd", "sdd.config.yaml"), `ruta: ${o.ruta ?? "guiado"}\n`);
  writeFileSync(join(s1, "spec.md"), SPEC);
  if (o.plan) writeFileSync(join(s1, "plan.md"), PLAN);
  if (o.tareas) {
    writeFileSync(join(s1, "tareas.md"), TAREAS);
    writeFileSync(join(s1, ".estado-tareas.json"), JSON.stringify({ tareas: { T001: { estado: "pendiente" } } }));
  }
  return d;
}
const estadoDe = (/** @type {string} */ d) => JSON.parse(readFileSync(join(d, ".sdd", "estado.json"), "utf8"));

describe("1: después de firmar no se repite el plan", () => {
  test("lo que dice `aprobar` depende de lo que ya está escrito", () => {
    const con = proyecto({ plan: true, tareas: true });
    assert.match(siguienteTrasFirmar(con, estadoDe(con)), /di que ya firmaste.*sdd\.implementar/);
    assert.doesNotMatch(siguienteTrasFirmar(con, estadoDe(con)), /planificar/);
    const soloPlan = proyecto({ plan: true });
    assert.match(siguienteTrasFirmar(soloPlan, estadoDe(soloPlan)), /sdd\.tareas/);
    const sin = proyecto();
    assert.match(siguienteTrasFirmar(sin, estadoDe(sin)), /sdd\.planificar/);
  });

  test("la orden, con la firma ya hecha y todo preparado, manda a construir", () => {
    const d = proyecto({ plan: true, tareas: true });
    aprobarSpecDePrueba(d);
    const r = spawnSync(process.execPath, [CLI, "aprobar", "spec"], { cwd: d, encoding: "utf8", timeout: 120_000, env: { ...process.env, NO_COLOR: "1" } });
    assert.match(r.stdout, /ya está aprobada/, r.stdout + r.stderr);
    assert.match(r.stdout, /sdd\.implementar/);
    assert.doesNotMatch(r.stdout, /planificar|planificación/);
  });

  test("status no pide firmar hasta que hay plan y tareas (ruta guiada)", async () => {
    for (const o of [{}, { plan: true }]) {
      const { siguiente } = await estadoCambio(proyecto(o));
      assert.deepEqual([siguiente.actor, siguiente.accion, siguiente.orden], ["asistente", "guiado", "/forge"], JSON.stringify(o));
      assert.match(siguiente.texto, /plan/);
    }
    assert.equal((await estadoCambio(proyecto({ plan: true, tareas: true }))).siguiente.orden, "fragua aprobar spec");
  });

  test("lo que no es firma única sigue igual: ruta técnica, y volver a firmar lo que ya se firmó", async () => {
    assert.equal((await estadoCambio(proyecto({ ruta: "tecnico" }))).siguiente.orden, "fragua aprobar spec");
    const d = proyecto();
    aprobarSpecDePrueba(d);
    writeFileSync(join(d, ".sdd", "especificaciones", "s1", "spec.md"), `${SPEC}\nOtra cosa.\n`);
    const e = await estadoCambio(d);
    assert.deepEqual([e.aprobacion.estado, e.siguiente.orden], ["desactualizada", "fragua aprobar spec"]);
  });

  test("en la etapa de tareas, las que ya están junto a la especificación no se piden otra vez", async () => {
    const d = proyecto({ plan: true, tareas: true, estado: { pipeline_step: "tasks" } });
    aprobarSpecDePrueba(d);
    assert.equal((await estadoCambio(d)).siguiente.orden, "/sdd.implementar");
  });
});

/** Un terminal falso que contesta `respuesta`. @param {string} respuesta @param {(o: { entrada: any, salida: any }) => Promise<any>} hacer */
async function conTerminal(respuesta, hacer) {
  const entrada = Object.assign(new PassThrough(), { isTTY: true });
  const salida = Object.assign(new PassThrough(), { isTTY: true });
  let texto = "";
  salida.on("data", (c) => { texto += c; });
  const ci = process.env.CI;
  delete process.env.CI;
  try {
    const p = hacer({ entrada, salida });
    entrada.end(respuesta);
    return { valor: await p, texto };
  } finally { if (ci !== undefined) process.env.CI = ci; }
}

/** `fragua init` de verdad, con la entrada y la salida marcadas como terminal. @param {string[]} args @param {string} entrada @param {boolean} [tty] */
function init(args, entrada, tty = true) {
  const base = temporal();
  const cwd = join(base, "proy"), casa = join(base, "casa"), previo = join(base, "tty.mjs");
  mkdirSync(cwd); mkdirSync(casa);
  writeFileSync(previo, "for (const s of [process.stdin, process.stdout]) Object.defineProperty(s, 'isTTY', { value: true });\n");
  /** @type {Record<string, string>} */ const env = { ...entornoLimpio(casa), NO_COLOR: "1" };
  for (const k of Object.keys(env)) if (/LLM_PROVIDER|_API_KEY|OLLAMA/.test(k)) delete env[k];
  const r = spawnSync(process.execPath, [...(tty ? ["--import", pathToFileURL(previo).href] : []), CLI, "init", ...args], { cwd, input: entrada, encoding: "utf8", timeout: 240_000, env });
  return { cwd, codigo: r.status, salida: r.stdout ?? "", todo: `${r.stdout ?? ""}\n${r.stderr ?? ""}` };
}

describe("2 y 12: página sencilla o programa", () => {
  test("la pregunta distingue página y programa; Enter es programa y sin terminal no se pregunta", async () => {
    assert.equal((await conTerminal("1\n", preguntarTipo)).valor, "pagina");
    assert.equal((await conTerminal("2\n", preguntarTipo)).valor, "programa");
    const enter = await conTerminal("\n", preguntarTipo);
    assert.equal(enter.valor, "programa");
    assert.match(enter.texto, /página/i);
    assert.equal(await preguntarTipo({ entrada: new PassThrough(), salida: new PassThrough() }), null);
  });

  test("la hoja de la página tiene tres pasos y nada de programador", async () => {
    const { texto } = await conTerminal("", (o) => preguntarViaYGuiar({ ...o, tipo: "pagina", herramienta: "claude", cwd: "/x" }));
    assert.equal(texto, hojaDePagina({ carpeta: "/x", herramienta: "claude" }));
    assert.equal(texto.match(/^ {2}\d\. /gm)?.length, 3);
    assert.match(texto, /1\..*\/forge[\s\S]*2\..*página[\s\S]*3\..*fragua comprobar-sitio/);
    assert.doesNotMatch(texto, /sdd\.|aprobar|llm\.provider/);
    assert.match(hojaDePagina({ carpeta: "/x", herramienta: "codex" }), /\$forge/);
  });

  test("init con una persona delante y «página»: recuadro, tres pasos y ninguna pregunta de proveedor", () => {
    const r = init(["--integracion", "claude"], "1\n");
    assert.equal(r.codigo, 0, r.todo);
    assert.match(r.salida, /Fragua instalado/);
    assert.match(r.salida, /fragua comprobar-sitio/);
    assert.doesNotMatch(r.salida, /quieres que Fragua construya|\/sdd\.especificar|\/sdd\.planificar|fragua aprobar spec/);
    assert.ok(r.salida.indexOf("página") < r.salida.indexOf("Fragua instalado"), "se pregunta antes de escribir");
  });

  test("init con una persona delante y «programa»: el resultado, la pregunta del proveedor y después su hoja de ruta", () => {
    const r = init(["--integracion", "claude"], "2\n");
    assert.equal(r.codigo, 0, r.todo);
    assert.match(r.salida, /Fragua instalado[\s\S]*quieres que Fragua construya[\s\S]*Tu hoja de ruta[\s\S]*\/forge/);
    assert.doesNotMatch(r.salida, /comprobar-sitio/);
  });

  test("sin terminal: no se pregunta nada, y la hoja de ruta sale igual", () => {
    const r = init(["--integracion", "claude"], "1\n", false);
    assert.equal(r.codigo, 0, r.todo);
    assert.doesNotMatch(r.salida, /página sencilla|quieres que Fragua construya/);
    assert.match(r.salida, /Fragua instalado[\s\S]*Tu hoja de ruta[\s\S]*\/forge/);
  });
});

describe("la pregunta de calidad y costo se quitó del asistente", () => {
  test("no se pregunta; un proyecto que ya tenía la anotación sigue cargando y la conserva", () => {
    // Solo para mí, sin datos, pagos, sesión ni borrado: modo personal, que nace sin puertas pendientes
    const respuestas = "1\n2\n2\n2\n2\n1\n3\n1\n";
    const r = init(["--guided"], respuestas, false);
    assert.equal(r.codigo, 0, r.todo);
    assert.doesNotMatch(r.salida, /calidad\/costo|^\s+Modelo:/m);
    assert.match(r.salida, /Son 8 preguntas/);
    const archivo = join(r.cwd, ".sdd", "sdd.config.yaml");
    writeFileSync(archivo, readFileSync(archivo, "utf8").replace(/^(\s+modelo:\s*)medio/gm, "$1economico"));
    assert.match(readFileSync(archivo, "utf8"), /modelo: economico/);
    const env = { ...entornoLimpio(join(r.cwd, "..", "casa")), NO_COLOR: "1" };
    for (const args of [["config", "validate"], ["status"], ["init", "--guided"]]) {
      const x = spawnSync(process.execPath, [CLI, ...args], { cwd: r.cwd, input: respuestas, encoding: "utf8", timeout: 240_000, env });
      assert.equal(x.status, 0, `${args.join(" ")}: ${x.stdout}${x.stderr}`);
    }
    assert.match(readFileSync(archivo, "utf8"), /modelo: economico/);
  });
});

describe("los textos dicen lo que el código hace", () => {
  const forge = leer("commands/forge.md");
  const fila = (/** @type {string} */ t) => forge.split("\n").find((l) => l.startsWith("|") && l.includes(t)) ?? "";

  test("3: «hay un bug» sin tareas abiertas va al cambio pequeño, con no_cambiar", () => {
    assert.match(fila("hay un bug"), /[Ss]in tareas abiertas[^|]*[Cc]ambio pequeño/);
    assert.match(forge, /\*\*Corregir un fallo\.\*\*[^\n]*`no_cambiar`/);
    assert.match(leer("commands/sdd.tareas.md"), /"no_cambiar"/);
  });

  test("4: publicar tiene salida sin una skill que no se instala ni un proveedor concreto", () => {
    const publicar = fila("`/sdd.desplegar` |");
    const sin = forge.split("\n").find((l) => l.startsWith("| `/sdd.desplegar` |")) ?? "";
    for (const t of [publicar, sin]) assert.doesNotMatch(t, /vercel/i);
    assert.match(sin, /confirmación/);
    const guia = leer("docs/QUIERO-CREAR-ALGO.md");
    const apartado = /## Cómo ponerla en internet\n([\s\S]*?)\n## /.exec(guia)?.[1] ?? "";
    assert.match(apartado, /index\.html/);
    assert.doesNotMatch(apartado, /vercel|netlify|cloudflare|github pages/i);
  });

  test("6: elegir «en tu equipo» avisa de que verificar sigue necesitando Docker", () => {
    const e = leer("commands/sdd.especificar.md");
    assert.match(e.slice(e.indexOf("## PASO 3b"), e.indexOf("## PASO 4")), /\*\*En tu equipo\*\*[^\n]*`fragua verificar`[^\n]*Docker/);
  });

  test("11: la segunda firma no depende de dónde se prueba", () => {
    for (const [r, malo] of /** @type {[string, RegExp][]} */ ([
      ["README.md", /Con pruebas en tu equipo, aprueba de nuevo/], ["QUICK-START.md", /Con las pruebas en tu equipo, vuelve a aprobar/],
      ["README.en.md", /With tests on your computer, approve again/], ["QUICK-START.en.md", /With tests on your computer, approve again/],
      ["commands/sdd.tareas.md", /Si la especificación dice pruebas_en: equipo: antes de implementar/],
    ])) assert.doesNotMatch(leer(r), malo, r);
    const i = leer("commands/sdd.implementar.md");
    assert.match(i.slice(i.indexOf("## Dónde corren"), i.indexOf("## PASO 2")), /En los dos casos[^\n]*fragua aprobar spec/);
  });

  test("lo que ya existe no se anuncia como planificado", () => {
    assert.doesNotMatch(leer("README.md"), /«Paso N de 5» está planificado/);
    assert.doesNotMatch(leer("README.en.md"), /"Step N of 5" is planned/);
    assert.doesNotMatch(leer("docs/QUIERO-INTEGRARLO-EN-MI-EQUIPO.md"), /no existe en esta versión/);
    assert.doesNotMatch(leer("docs/PROBLEMAS-CONOCIDOS.md"), /recibe la tarea, sus archivos y los criterios citados, no el plan/);
  });
});
