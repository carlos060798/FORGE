// @ts-check
/**
 * D1-B7 (consenso3 340 §4, §6): `/sdd.diseñar` encadena el departamento en orden; la persona «guiado» (quien no es técnico)
 * recibe la orden de diseño, los agentes y las skills de diseño en todos los anfitriones; el perfil esencial no crece
 * (sus topes de tamaño siguen) y la persona «individual» no cambia.
 */
import { test, describe, after } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, readdirSync, realpathSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { AGENTES_DE_RUTA, COMANDOS_DE_RUTA, PERFILES, SKILLS_DE_RUTA, incluyeComando } from "../core/instalacion/perfiles.js";
import { forge } from "./instalacion-ayudas.js";
import { AGENTES_DISENO, SKILLS_DISENO, leer } from "./d1-ayudas.js";

const creadas = [];
after(() => { for (const d of creadas) rmSync(d, { recursive: true, force: true, maxRetries: 3 }); });
const temporal = (p) => { const d = realpathSync(mkdtempSync(join(tmpdir(), p))); creadas.push(d); return d; };

describe("D1-B7: orden del departamento en /sdd.diseñar", () => {
  const t = leer("commands", "sdd.diseñar.md");
  test("nombra entrevista → flujo → director → crítico → presentar → 5 s → producto → redactor → crítico → presentar, en ese orden", () => {
    const orden = ["entrevista-de-diseno", "diagramas", "director-de-arte", "critico-visual", "presentar-diseno", "5 segundos", "disenador-de-producto", "redactor-de-interfaz"];
    let desde = 0;
    for (const p of orden) {
      const i = t.indexOf(p, desde);
      assert.ok(i >= 0, `${p} falta o va fuera de orden`);
      desde = i + 1;
    }
    assert.ok(t.indexOf("critico-visual", t.indexOf("redactor-de-interfaz")) > 0, "segunda crítica tras el microtexto");
  });
  test("cada paso del departamento nombra el archivo que deja", () => {
    for (const f of ["brief.md", "flujos.md", "direcciones/", "critica.md", "decision.md", "pantallas/", "microtexto.md", "index.html"]) assert.ok(t.includes(f), f);
  });
  test("subórdenes critica, microtexto y --direcciones; y la alternativa si la comprobación sin modelo aún no existe", () => {
    assert.match(t, /\/sdd\.diseñar critica/);
    assert.match(t, /\/sdd\.diseñar microtexto/);
    assert.match(t, /--direcciones 1\|3/);
    assert.match(t, /diseno comprobar/);
    assert.match(t, /si la orden no existe/i);
  });
  test("anfitrión sin agentes aparte: los papeles en secuencia con contexto limpio", () => {
    assert.match(t, /sin agentes aparte/i);
    assert.match(t, /mismo-modelo-sin-agente-aparte/);
  });
});

describe("D1-B7: la persona guiada recibe el departamento de diseño", () => {
  test("perfiles: skills, agentes y la orden de diseño de la persona guiada", () => {
    for (const s of SKILLS_DISENO) assert.ok(SKILLS_DE_RUTA.guiado.includes(s), s);
    for (const a of [...AGENTES_DISENO, "architecture-designer"]) assert.ok(AGENTES_DE_RUTA.guiado.includes(a), a);
    assert.ok(COMANDOS_DE_RUTA.guiado.includes("sdd.diseñar"));
    assert.equal(incluyeComando("esencial", "sdd.diseñar"), false, "el esencial no cambia");
    assert.equal(incluyeComando("esencial", "sdd.diseñar", COMANDOS_DE_RUTA.guiado), true);
    assert.ok(PERFILES.esencial.skills.length <= 9 && PERFILES.esencial.agentes.length <= 6, "topes del esencial intactos");
  });

  test("init --persona guiado instala lo de diseño en Claude Code y en las carpetas comunes (Codex, Gemini y demás)", () => {
    const cwd = temporal("fragua-d1-"), home = temporal("fragua-d1-h-");
    const r = forge(cwd, home, "init", "--persona", "guiado", "--integracion", "claude,codex,gemini");
    assert.equal(r.status, 0, r.salida);
    const claudeSkills = readdirSync(join(cwd, ".claude", "skills"));
    for (const s of SKILLS_DISENO) assert.ok(claudeSkills.includes(s), `.claude/skills/${s}`);
    for (const a of AGENTES_DISENO) assert.ok(existsSync(join(cwd, ".claude", "agents", `${a}.md`)), `.claude/agents/${a}.md`);
    assert.ok(existsSync(join(cwd, ".claude", "commands", "sdd.diseñar.md")) || claudeSkills.includes("sdd-disenar"), "orden de diseño en Claude Code");
    const comunes = readdirSync(join(cwd, ".agents", "skills"));
    for (const s of [...SKILLS_DISENO, "sdd-disenar", ...AGENTES_DISENO.map((a) => `rol-${a}`)]) assert.ok(comunes.includes(s), `.agents/skills/${s}`);
    const gemini = join(cwd, ".gemini", "skills");
    if (existsSync(gemini)) for (const s of SKILLS_DISENO) assert.ok(readdirSync(gemini).includes(s), `.gemini/skills/${s}`);
  });

  test("la ruta técnica con el perfil esencial no lleva piezas de diseño", () => {
    const cwd = temporal("fragua-d1-i-"), home = temporal("fragua-d1-ih-");
    const r = forge(cwd, home, "init", "--ruta", "tecnico", "--perfil", "esencial");
    assert.equal(r.status, 0, r.salida);
    const skills = readdirSync(join(cwd, ".claude", "skills"));
    assert.ok(!skills.includes("direccion-de-arte"));
    assert.ok(!existsSync(join(cwd, ".claude", "agents", "director-de-arte.md")));
  });
});
