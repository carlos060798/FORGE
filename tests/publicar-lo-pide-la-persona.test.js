// @ts-check
/**
 * Publicar lo pide la persona, no el asistente. Las órdenes de publicación (`/sdd.desplegar`, `/sdd.release`, `/sdd.canary`
 * y la skill `vercel-deploy`) llevan en Claude Code `disable-model-invocation: true` y ninguna trae la terminal (`Bash`)
 * concedida de antemano. La clave es de Claude Code: no llega a la variante de ninguna otra herramienta.
 *
 * Mira el origen, lo generado en disco y las variantes de todos los perfiles. No prueba que Claude Code obedezca la clave:
 * eso solo se ve en una sesión real.
 */
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

import { variantesDePerfil } from "../core/enrutador/matriz.js";
import { CLAVES_PERFIL, PERFILES } from "../core/enrutador/perfiles.js";
import { validarVariante } from "../core/enrutador/validar.js";
import { carpetasDeSkills, necesitaVariante, perfilCompartido, variantePorSkill } from "../core/instalacion/plan-instalacion.js";
import { nombreDeSkill, separarCabecera, validarSkill } from "../core/instalacion/skills-de-comandos.js";
import { leerFuentes } from "../scripts/fuentes-enrutador.mjs";
import { ROOT } from "./helpers.js";

const CLAVE = "disable-model-invocation";
const COMANDOS = ["sdd.canary", "sdd.desplegar", "sdd.release"];
const SKILL = "vercel-deploy";
const ORIGENES = [...COMANDOS.map((c) => `commands/${c}`), `skills/${SKILL}`];
const GENERADAS = COMANDOS.map((c) => `skills-generadas/${nombreDeSkill(c)}`);
/** Lo que publica o lleva a publicar: además, el alias retirado, que remite a la skill vigente. */
const SIN_TERMINAL = new Set([...ORIGENES, ...GENERADAS, "skills/deploy-vercel"]);

const leer = (/** @type {string} */ r) => readFileSync(join(ROOT, r), "utf8").replace(/\r\n/g, "\n");
/** Cabecera de un Markdown; en un `.toml`, lo que hay antes del texto de la orden. */
const cabecera = (/** @type {string} */ t) => (t.startsWith("---\n") ? t.split("\n---\n")[0] : t.split("\nprompt = ")[0]);
const valor = (/** @type {string} */ t, /** @type {string} */ clave) => new RegExp(`^${clave}:[ \\t]*(.*)$`, "m").exec(cabecera(t))?.[1];
const concedeTerminal = (/** @type {string} */ t) => /^\s*(allowed-tools|forge-tools|tools):.*\bBash\b/m.test(cabecera(t));

const fuentes = leerFuentes(ROOT);
const nombresMd = (/** @type {string} */ dir) => readdirSync(join(ROOT, dir)).filter((f) => f.endsWith(".md")).map((f) => f.slice(0, -3));

describe("el origen", () => {
  test("llevan la clave las cuatro órdenes de publicación, y ninguna otra", () => {
    const con = [...fuentes.comandos.map((c) => ({ ...c, id: `commands/${c.nombre}` })), ...fuentes.skills.map((s) => ({ ...s, id: `skills/${s.nombre}` }))]
      .filter((f) => valor(f.texto, CLAVE) !== undefined);
    assert.deepEqual(con.map((f) => f.id).sort(), [...ORIGENES].sort());
    for (const f of con) assert.equal(valor(f.texto, CLAVE), "true", f.id);
  });

  test("ninguna trae la terminal concedida, y siguen declarando sus herramientas", () => {
    for (const id of [...ORIGENES, "skills/deploy-vercel"]) {
      const t = leer(id.startsWith("skills/") ? `${id}/SKILL.md` : `${id}.md`);
      assert.ok(valor(t, "allowed-tools")?.trim(), `${id}: allowed-tools vacío`);
      assert.equal(concedeTerminal(t), false, `${id}: Bash concedido de antemano`);
    }
  });
});

describe("lo generado en disco", () => {
  test("los comandos de Claude Code llevan la clave y no traen Bash; los demás comandos no llevan la clave", () => {
    const dir = "anfitriones/claude/commands";
    const con = nombresMd(dir).filter((n) => valor(leer(`${dir}/${n}.md`), CLAVE) === "true").sort();
    assert.deepEqual(con, COMANDOS);
    for (const n of COMANDOS) assert.equal(concedeTerminal(leer(`${dir}/${n}.md`)), false, n);
  });

  test("las skills generadas, que son para las demás herramientas, no llevan la clave ni traen Bash", () => {
    for (const g of fuentes.generadas ?? []) assert.equal(valor(g.texto, CLAVE), undefined, g.nombre);
    for (const id of GENERADAS) assert.equal(concedeTerminal(leer(`${id}/SKILL.md`)), false, id);
  });
});

describe("las variantes de todas las herramientas", () => {
  test("Claude Code: los comandos y la skill conservan la clave", () => {
    const vs = variantesDePerfil(fuentes, PERFILES.claude);
    for (const id of ORIGENES) {
      const v = vs.find((x) => x.origen === id && x.tipo === (id.startsWith("commands/") ? "comando" : "skill"));
      assert.ok(v, id);
      assert.equal(valor(v.contenido, CLAVE), "true", id);
    }
    // Claude Code recibe los comandos, no las skills generadas de ellos: por eso esas no necesitan la clave
    assert.equal(carpetasDeSkills(["claude"])[0].conGeneradas, false);
  });

  test("Claude Code: el instalador y el plugin copian la skill tal cual, con la clave", () => {
    assert.equal(necesitaVariante(leer(`skills/${SKILL}/SKILL.md`), PERFILES.claude), false);
    assert.deepEqual(JSON.parse(leer(".claude-plugin/plugin.json")).skills, ["./skills/"]);
  });

  for (const clave of CLAVES_PERFIL) {
    test(`${clave}: Bash no viene concedido${clave === "claude" ? "" : " y la clave no aparece en ninguna cabecera"}`, () => {
      const vs = variantesDePerfil(fuentes, PERFILES[clave]);
      const publican = vs.filter((v) => SIN_TERMINAL.has(v.origen));
      // Los comandos solo tienen variante propia donde la herramienta los admite; las skills, en todas
      const vistos = new Set(publican.map((v) => v.origen));
      for (const id of [...SIN_TERMINAL].filter((x) => !x.startsWith("commands/"))) assert.ok(vistos.has(id), id);
      for (const v of publican) assert.equal(concedeTerminal(v.contenido), false, v.ruta);
      if (clave !== "claude") for (const v of vs) assert.ok(!cabecera(v.contenido).includes(CLAVE), v.ruta);
    });
  }

  test("una carpeta que leen varias herramientas tampoco recibe la clave", () => {
    const v = variantePorSkill(leer(`skills/${SKILL}/SKILL.md`), perfilCompartido([PERFILES.codex, PERFILES.gemini]), {});
    assert.ok(!cabecera(v.contenido).includes(CLAVE));
  });

  test("el validador rechaza la clave donde el perfil no la admite, y fuera de Claude Code no es del estándar", () => {
    const md = `---\nname: x\ndescription: "d"\n${CLAVE}: true\n---\n\ncuerpo\n`;
    const errores = (/** @type {string} */ c) => validarVariante({ tipo: "skill", ruta: "a/x/SKILL.md", contenido: md }, PERFILES[c]).errores;
    assert.deepEqual(errores("claude"), []);
    for (const c of CLAVES_PERFIL.filter((k) => k !== "claude")) assert.ok(errores(c).some((e) => e.includes(CLAVE)), c);
    assert.ok(validarSkill("x", md, { estricto: true }).some((e) => e.includes(CLAVE)));
  });
});

describe("quien encadena hacia una orden de publicación se la pide a la persona", () => {
  test("ningún handoff lleva a ellas", () => {
    for (const c of fuentes.comandos) {
      const destinos = (separarCabecera(c.texto).bloques.get("handoffs") ?? []).map((l) => /comando:\s*(\S+)/.exec(l)?.[1]);
      for (const d of destinos) assert.ok(!COMANDOS.includes(d ?? ""), `${c.nombre} → ${d}`);
    }
  });

  test("las órdenes que llevan a publicar dicen qué escribir", () => {
    for (const n of ["forge", "sdd", "sdd.crear-app", "sdd.crear-mcp", "sdd.qa", "sdd.verificar", "sdd.constitucion"]) {
      assert.match(leer(`commands/${n}.md`), /escrib[aei]\w*[^\n]{0,40}`?\/sdd\.desplegar/i, n);
    }
    assert.match(leer("commands/sdd.desplegar.md"), /escrib[aei]\w*[^\n]{0,40}`?\/sdd\.canary/i);
    assert.match(leer("skills/deploy-vercel/SKILL.md"), /escriba[^\n]{0,40}`\/sdd\.desplegar vercel`/i);
  });

  test("ninguna promete lanzarla por su cuenta", () => {
    assert.doesNotMatch(leer("commands/sdd.verificar.md"), /inicio el despliegue autom[aá]ticamente|¿Continúo con `\/sdd\.desplegar`/);
    assert.doesNotMatch(leer("commands/sdd.crear-app.md"), /lo hago yo/);
    assert.doesNotMatch(leer("commands/forge.md"), /activa el skill `skills\/vercel-deploy/);
  });

  test("las puertas de entrada avisan de que esas órdenes pueden no verse en la lista aunque estén instaladas", () => {
    for (const n of ["forge", "sdd"]) {
      const parrafo = leer(`commands/${n}.md`).split("\n").find((l) => l.includes("**Publicar lo pide la persona.**")) ?? "";
      for (const c of COMANDOS) assert.ok(parrafo.includes(`\`/${c}\``), `${n}: ${c}`);
      assert.match(parrafo, /no aparecer/, n);
    }
  });
});
