// @ts-check
/**
 * Spec 2026-12-04-perfil-esencial-solo-lo-que-usa (brecha C-06): el perfil esencial instala solo lo que sus órdenes usan, y el
 * tamaño se MIDE sobre instalaciones reales en carpetas temporales.
 */
import { test, describe, before, after } from "node:test";
import assert from "node:assert/strict";
import { cpSync, existsSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { ALIAS_RETIRADOS } from "../core/instalacion/catalogo.js";
import { PERFILES, AGENTES_DE_RUTA, COMANDOS_DE_RUTA, SKILLS_DE_RUTA } from "../core/instalacion/perfiles.js";
import { leerConfigCiclo, leerRutasProtegidas } from "../core/ciclo/config.js";
import { leerPuertas } from "../core/puertas/config.js";
import { leerConfigLlm } from "../core/llm-providers/index.js";
import { leerSddConfig } from "../guardian/shared/config.js";
import { ROOT, forge } from "./instalacion-ayudas.js";

/** Carpetas temporales de este archivo: se borran al terminar. */
const creadas = [];
after(() => { for (const d of creadas) rmSync(d, { recursive: true, force: true, maxRetries: 3 }); });
const temporal = (p) => { const d = realpathSync(mkdtempSync(join(tmpdir(), p))); creadas.push(d); return d; };
const texto = (...r) => readFileSync(join(...r), "utf8").replace(/\r\n/g, "\n");
const nombres = (dir) => (existsSync(dir) ? readdirSync(dir).map((n) => n.replace(/\.md$/, "")).sort() : []);
const AGENTES = nombres(join(ROOT, "agents"));
const SKILLS = nombres(join(ROOT, "skills"));
const ESENCIAL = /** @type {any} */ (PERFILES.esencial);

/** Agentes con `activo: true` en la sección `agentes:`. */
function activos(yaml) {
  const bloque = /^agentes:\s*\n((?:(?:[ \t#][^\n]*)?\n)*)/m.exec(yaml)?.[1] ?? "";
  return [...bloque.matchAll(/^ {2}([a-z-]+):[^\n]*\n(?: {4}[^\n]*\n)*? {4}activo:\s*true/gm)].map((m) => m[1]).sort();
}

/** Valor sin comentario: entre comillas, lo que va entre ellas; si no, hasta el primer «#» precedido de espacio. */
const valorDe = (v) => /^\s*(["'])(.*?)\1/.exec(v)?.[2] ?? v.replace(/\s+#.*$/, "").trim();

/** Hojas `ruta → valor` de un YAML sencillo (mapas, listas con guion); sin comentarios. */
function hojas(yaml) {
  /** @type {[number, string][]} */ const pila = [];
  /** @type {Record<string, string[]>} */ const r = {};
  for (const cruda of yaml.split("\n")) {
    const l = cruda.replace(/^\s*#.*$/, "");
    if (!l.trim()) continue;
    const sangria = l.search(/\S/);
    const item = /^\s*-\s*(.*)$/.exec(l);
    if (item) { const ruta = pila.filter(([s]) => s <= sangria).map(([, k]) => k).join("."); (r[ruta] ??= []).push(valorDe(item[1])); continue; }
    const m = /^\s*([^:#]+):(.*)$/.exec(l);
    if (!m) continue;
    while (pila.length && pila[pila.length - 1][0] >= sangria) pila.pop();
    pila.push([sangria, m[1].trim()]);
    if (valorDe(m[2]) !== "") r[pila.map(([, k]) => k).join(".")] = [valorDe(m[2])];
  }
  return r;
}

function instalar(...args) {
  const cwd = temporal("fragua-medido-"), home = temporal("fragua-medido-h-");
  const r = forge(cwd, home, "init", ...args);
  assert.equal(r.status, 0, r.salida);
  return { cwd, home, salida: r.salida };
}

/** El perfil esencial a secas: la ruta guiada, la de por defecto, le suma el diseño (se mide aparte, abajo). */
const SOLO_ESENCIAL = ["--ruta", "tecnico", "--perfil", "esencial"];

describe("perfil esencial medido (claude)", () => {
  /** @type {{ cwd: string, home: string, salida: string }} */ let e;
  before(() => { e = instalar("--integracion", "claude", ...SOLO_ESENCIAL); }, { timeout: 200_000 });

  test("CA-001-04: topes de tamaño: 6 agentes, 7 instrucciones de apoyo y 180 líneas de configuración", () => {
    const agentes = nombres(join(e.cwd, ".claude", "agents"));
    const skills = nombres(join(e.cwd, ".claude", "skills"));
    // Se mide la configuración corta: sin lo que añaden las opciones explícitas de esta medida (ruta e instalacion)
    const lineas = texto(e.cwd, ".sdd", "sdd.config.yaml").replace(/^ruta:.*\n/m, "").replace(/^instalacion:.*\n(?:[ \t]+.*\n?)*/m, "").trimEnd().split("\n").length;
    assert.ok(agentes.length <= 6, `${agentes.length} agentes`);
    assert.ok(skills.length <= 7, `${skills.length} skills: ${skills}`);
    assert.ok(lineas <= 180, `${lineas} líneas de configuración`);
  });

  test("CA-001-01 y CA-001-02: exactamente los agentes activos y las skills del perfil", () => {
    assert.deepEqual(nombres(join(e.cwd, ".claude", "agents")), activos(texto(e.cwd, ".sdd", "sdd.config.yaml")));
    assert.deepEqual(nombres(join(e.cwd, ".claude", "agents")), [...ESENCIAL.agentes].sort());
    assert.deepEqual(nombres(join(e.cwd, ".claude", "skills")), [...ESENCIAL.skills].sort());
  });

  test("CA-001-02: toda skill que las órdenes esenciales mandan usar está instalada", () => {
    // J-08: desplegar es opcional. `/forge` nombra la skill de despliegue; la orden dice cómo instalar lo que falta (perfil completo).
    // 540 §1: el diseño no entra en el esencial (sus topes se miden con la ruta guiada); `/forge` dice cómo instalarlo.
    const OPCIONALES = { forge: ["vercel-deploy", "diagramas", "entrevista-de-diseno", "microtexto", "presentar-diseno"] };
    for (const c of ESENCIAL.comandos) {
      const t = texto(ROOT, "commands", `${c}.md`);
      for (const s of SKILLS) {
        if (!new RegExp(`(?<![\\w-])${s}(?![\\w-])`).test(t)) continue;
        if (OPCIONALES[c]?.includes(s)) { assert.match(t, /perfil completo/, `${c} nombra ${s}`); continue; }
        assert.ok(ESENCIAL.skills.includes(s), `${c} usa ${s}`);
      }
    }
  });

  test("CA-002-03: lo instalado que nombra una skill o un agente ausente dice cómo instalarlo", () => {
    const comandos = readdirSync(join(e.cwd, ".claude", "commands")).map((f) => [`commands/${f}`, texto(e.cwd, ".claude", "commands", f)]);
    const skills = ESENCIAL.skills.map((s) => [`skills/${s}`, texto(e.cwd, ".claude", "skills", s, "SKILL.md")]);
    for (const [ruta, t] of [...comandos, ...skills]) {
      const faltan = SKILLS.filter((s) => !ESENCIAL.skills.includes(s) && new RegExp(`\`${s}\``).test(t));
      if (faltan.length) assert.match(t, /perfil completo/, `${ruta} nombra ${faltan}`);
    }
    for (const [ruta, t] of comandos) {
      const faltan = AGENTES.filter((a) => !ESENCIAL.agentes.includes(a) && new RegExp(`\`${a}\``).test(t));
      if (faltan.length) assert.match(t, /## Agentes fuera del perfil esencial[\s\S]*perfil completo/, `${ruta} nombra ${faltan}`);
    }
  });

  test("CA-002-05: el resumen no afirma que no se omitió nada", () => {
    assert.doesNotMatch(e.salida, /nada omitido/);
    assert.match(e.salida, /No instalado:[^\n]*fragua update --ruta tecnico/);
  });

  test("CA-001-03: cada valor de la configuración corta es el de la completa, y el motor lee lo mismo", () => {
    const corta = texto(ROOT, "configuracion-ejemplo", "sdd.config.esencial.yaml");
    const completa = texto(ROOT, "configuracion-ejemplo", "sdd.config.yaml");
    assert.equal(texto(e.cwd, ".sdd", "sdd.config.yaml").startsWith(corta.trimEnd()), true);
    const c = hojas(corta), g = hojas(completa);
    for (const [ruta, v] of Object.entries(c)) assert.deepEqual(v, g[ruta], ruta);
    // Lo que se omite: secciones que nada del esencial usa, las descripciones y tres claves de calidad que ningún código lee
    const sinLector = ["calidad.permitir_warnings_lint", "calidad.permitir_codigo_comentado", "calidad.longitud_archivo_maxima"];
    // E6-01: los agentes retirados no viajan en la configuración corta
    const retirado = (r) => ALIAS_RETIRADOS.some((a) => a.tipo === "agente" && r.startsWith(`agentes.${a.nombre}.`));
    const omitidas = new Set(Object.keys(g).filter((r) => !(r in c) && !retirado(r)).map((r) => (r.endsWith(".descripcion") ? "descripcion" : sinLector.includes(r) ? "calidad sin lector" : r === "motor.trabajar_en" ? "dónde construir, opcional" : r.split(".")[0])));
    assert.deepEqual([...omitidas].sort(), ["calidad sin lector", "compresion", "control_versiones", "descripcion", "dónde construir, opcional", "figma", "mapeos"]);

    const dir = (yaml) => { const d = temporal("fragua-cfg-"); cpSync(join(e.cwd, ".sdd"), join(d, ".sdd"), { recursive: true }); writeFileSync(join(d, ".sdd", "sdd.config.yaml"), yaml); return d; };
    const a = dir(corta), b = dir(completa);
    assert.deepEqual(leerConfigCiclo(a), leerConfigCiclo(b));
    assert.deepEqual(leerRutasProtegidas(a), leerRutasProtegidas(b));
    assert.deepEqual(leerPuertas(a), leerPuertas(b));
    // El lector de «llm:» deja el comentario pegado al valor y quien lo consume lo quita: se compara ya sin comentario
    const llm = (d) => Object.fromEntries(Object.entries(leerConfigLlm(d)).map(([k, v]) => [k, valorDe(String(v))]));
    assert.deepEqual(llm(a), llm(b));
    assert.deepEqual(leerSddConfig(a), leerSddConfig(b));
  });

  test("CA-002-02: una instalación anterior no pierde nada y la actualización refresca lo que ya estaba", () => {
    const { cwd, home } = instalar(...SOLO_ESENCIAL);
    const vieja = join(cwd, ".claude", "skills", "indexador");
    cpSync(join(ROOT, "skills", "indexador"), vieja, { recursive: true });
    writeFileSync(join(vieja, "SKILL.md"), "versión vieja\n");
    writeFileSync(join(cwd, ".claude", "agents", "revisor.md"), "versión vieja\n");
    const r = forge(cwd, home, "update");
    assert.equal(r.status, 0, r.salida);
    assert.notEqual(texto(vieja, "SKILL.md"), "versión vieja\n");
    assert.notEqual(texto(cwd, ".claude", "agents", "revisor.md"), "versión vieja\n");
    assert.ok(!existsSync(join(cwd, ".claude", "agents", "critico.md")), "no añade lo que no estaba");
  });

  test("CA-002-04: el diagnóstico avisa de un agente activado que no está instalado", () => {
    const { cwd, home } = instalar();
    const ruta = join(cwd, ".sdd", "sdd.config.yaml");
    writeFileSync(ruta, texto(ruta).replace(/( {2}critico:\n {4}activo: )false/, "$1true"));
    const r = forge(cwd, home, "doctor");
    assert.match(r.salida, /critico[^\n]*no está instalado[^\n]*\n\s+Qué hacer:[^\n]*fragua update/);
  });
});

describe("perfil esencial en otras herramientas y plantillas", () => {
  test("CA-001-01: codex recibe solo las skills, los roles y los agentes nativos del perfil", () => {
    const { cwd } = instalar("--integracion", "codex", ...SOLO_ESENCIAL);
    const skills = readdirSync(join(cwd, ".agents", "skills")).sort();
    assert.deepEqual(skills.filter((n) => n.startsWith("rol-")), ESENCIAL.agentes.map((a) => `rol-${a}`).sort());
    assert.equal(skills.length, ESENCIAL.skills.length + ESENCIAL.comandos.length + ESENCIAL.agentes.length, skills.join(" "));
    const nativos = readdirSync(join(cwd, ".codex", "agents")).map((n) => n.replace(/\.toml$/, "")).sort();
    assert.ok(nativos.length > 0 && nativos.every((n) => ESENCIAL.agentes.includes(n)), nativos.join(" "));
  });

  test("CA-001-01: lo que activa un preset pedido también se instala", () => {
    const { cwd } = instalar("--preset", "enterprise");
    const esperados = activos(texto(ROOT, "presets", "enterprise.yaml"));
    assert.ok(esperados.length > 6);
    assert.deepEqual(nombres(join(cwd, ".claude", "agents")), [...new Set([...ESENCIAL.agentes, ...esperados, ...AGENTES_DE_RUTA.guiado])].sort());
  });

  test("sin opciones (ruta guiada): el esencial más las piezas de diseño, y nada más", () => {
    const { cwd } = instalar("--integracion", "claude");
    const unir = (/** @type {readonly string[]} */ a, /** @type {readonly string[]} */ b) => [...new Set([...a, ...b])].sort();
    assert.deepEqual(nombres(join(cwd, ".claude", "agents")), unir(ESENCIAL.agentes, AGENTES_DE_RUTA.guiado));
    assert.deepEqual(nombres(join(cwd, ".claude", "skills")), unir(ESENCIAL.skills, SKILLS_DE_RUTA.guiado));
    assert.deepEqual(nombres(join(cwd, ".claude", "commands")), unir(ESENCIAL.comandos, COMANDOS_DE_RUTA.guiado));
  });

  test("CA-001-05: ruta guiada medida: 11 agentes, 21 skills, 7 órdenes y 6,5 KB de descripciones de skills como mucho", () => {
    const { cwd, salida } = instalar("--integracion", "claude", "--detalle");
    const agentes = nombres(join(cwd, ".claude", "agents")), skills = nombres(join(cwd, ".claude", "skills")), ordenes = nombres(join(cwd, ".claude", "commands"));
    const descripciones = skills.reduce((n, s) => n + Buffer.byteLength(/^description:[ \t]*(.*)$/m.exec(texto(cwd, ".claude", "skills", s, "SKILL.md"))?.[1] ?? ""), 0);
    assert.ok(agentes.length <= 11, `${agentes.length} agentes`);
    assert.ok(skills.length <= 21, `${skills.length} skills: ${skills}`);
    assert.ok(ordenes.length <= 7, `${ordenes.length} órdenes`);
    assert.ok(descripciones <= 6.5 * 1024, `${descripciones} bytes de descripciones`);
    for (const alias of ["elegir-direccion", "critica-diseno"]) assert.ok(!skills.includes(alias), alias);
    assert.match(salida, /Diseño instalado: 5 agentes, 14 skills[^\n]*--ruta tecnico --perfil esencial/);
  });

  test("informe 540, 1b: update añade el diseño una sola vez a una instalación sin ruta anotada, lo dice y la anota", () => {
    const { cwd, home } = instalar("--integracion", "claude");
    for (const s of SKILLS_DE_RUTA.guiado) rmSync(join(cwd, ".claude", "skills", s), { recursive: true, force: true });
    const yaml = join(cwd, ".sdd", "sdd.config.yaml");
    writeFileSync(yaml, texto(yaml).replace(/^ruta:.*\n/m, ""));
    const primera = forge(cwd, home, "update");
    assert.equal(primera.status, 0, primera.salida);
    assert.match(primera.salida, /Añadido: diseño \(5 agentes, 14 skills, \/sdd\.diseñar\)/);
    assert.ok(existsSync(join(cwd, ".claude", "skills", "direccion-de-arte", "SKILL.md")));
    assert.match(texto(yaml), /^ruta: guiado$/m);
    const segunda = forge(cwd, home, "update");
    assert.equal(segunda.status, 0, segunda.salida);
    assert.doesNotMatch(segunda.salida, /Añadido: diseño/);

    const tecnica = instalar("--integracion", "claude", ...SOLO_ESENCIAL);
    const r = forge(tecnica.cwd, tecnica.home, "update");
    assert.doesNotMatch(r.salida, /Añadido: diseño/);
    assert.ok(!existsSync(join(tecnica.cwd, ".claude", "skills", "direccion-de-arte")));
  });

  test("CA-002-01: el perfil completo trae todo, incluida la configuración completa", () => {
    const { cwd } = instalar("--perfil", "completo");
    assert.deepEqual(nombres(join(cwd, ".claude", "agents")), AGENTES);
    assert.deepEqual(nombres(join(cwd, ".claude", "skills")), SKILLS);
    assert.ok(texto(cwd, ".sdd", "sdd.config.yaml").startsWith(texto(ROOT, "configuracion-ejemplo", "sdd.config.yaml").trimEnd()));
  });
});
