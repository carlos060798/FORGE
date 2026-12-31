// @ts-check
/**
 * Los comandos `/sdd.*` y los agentes escriben `especificacion_activa` en `.sdd/estado.json`; el motor escribía `spec_activa`.
 * La puerta de aprobación (aprobaciones-identidad, `fragua aprobar`, la cadena de evidencia) leía solo `spec_activa`, así que
 * un usuario que seguía el flujo documentado no podía aprobar su especificación ni avanzar con `run`/`resume`
 * (auditoría funcional del 2026-11-28, confirmada ejecutando). Los tres lectores aceptan ahora los dos nombres.
 */
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";

import { specDeEstado, verificarAprobacionDeSpec } from "../core/aprobaciones-identidad.js";
import { forge } from "./instalacion-ayudas.js";

const temporal = (p) => realpathSync(mkdtempSync(join(tmpdir(), p)));
const ID = "2026-11-28-demo";

/** Proyecto con una spec en `.sdd/especificaciones/<ID>/spec.md` y un estado con los campos que se le pasen. */
function proyecto(estado) {
  const cwd = temporal("forge-alias-");
  mkdirSync(join(cwd, ".sdd", "especificaciones", ID), { recursive: true });
  writeFileSync(join(cwd, ".sdd", "especificaciones", ID, "spec.md"), "# Spec\n\n- [ ] CA-001-01 algo\n");
  writeFileSync(join(cwd, ".sdd", "estado.json"), JSON.stringify(estado));
  return cwd;
}

describe("specDeEstado acepta los dos nombres del campo", () => {
  for (const campo of ["spec_activa", "especificacion_activa"]) {
    test(`con ${campo}: id y ruta correctos, nunca «undefined»`, () => {
      const r = specDeEstado("/p", { [campo]: ID });
      assert.equal(r.id, ID);
      assert.match(r.ruta.split("\\").join("/"), new RegExp(`/\.sdd/especificaciones/${ID}/spec\.md$`));
      assert.doesNotMatch(r.ruta, /undefined/);
    });
  }
  test("si están los dos, manda spec_activa (la del motor)", () => {
    assert.equal(specDeEstado("/p", { spec_activa: "a", especificacion_activa: "b" }).id, "a");
  });
  test("un borrador explícito sigue mandando sobre los dos", () => {
    assert.equal(specDeEstado("/p", { spec_draft_path: "x/spec.md", especificacion_activa: ID }).ruta.split("\\").join("/").endsWith("x/spec.md"), true);
  });
});

describe("la puerta de aprobación con el estado que dejan los comandos", () => {
  test("sin aprobación dice que falta la aprobación, no que no puede leer la spec", () => {
    const cwd = proyecto({ especificacion_activa: ID, fase_actual: "tareas_generadas" });
    try {
      const m = verificarAprobacionDeSpec(cwd, { especificacion_activa: ID });
      assert.ok(m, "debe bloquear: nadie aprobó");
      assert.doesNotMatch(String(m), /No se puede leer la spec/);
      assert.match(String(m), /aprobaci[oó]n/i);
    } finally { rmSync(cwd, { recursive: true, force: true }); }
  });
  test("con spec_activa el mensaje es el mismo", () => {
    const cwd = proyecto({ spec_activa: ID });
    try {
      assert.match(String(verificarAprobacionDeSpec(cwd, { spec_activa: ID })), /no tiene una aprobaci[oó]n registrada/i);
    } finally { rmSync(cwd, { recursive: true, force: true }); }
  });
});

describe("fragua aprobar spec con el estado que dejan los comandos", () => {
  test("encuentra la spec: ya no dice «No hay spec activa» (pide terminal real, que es lo correcto sin TTY)", () => {
    const cwd = proyecto({ especificacion_activa: ID });
    const home = temporal("forge-alias-h-");
    try {
      const r = forge(cwd, home, "aprobar", "spec");
      assert.doesNotMatch(r.salida, /No hay spec activa/);
      assert.match(r.salida, /terminal|interactivo|TTY/i);
    } finally { rmSync(cwd, { recursive: true, force: true }); rmSync(home, { recursive: true, force: true }); }
  });
  test("sin ninguna spec ni borrador sí lo dice, y no remite a un comando ajeno al perfil esencial", () => {
    const cwd = temporal("forge-alias-"); const home = temporal("forge-alias-h-");
    try {
      mkdirSync(join(cwd, ".sdd"), { recursive: true });
      writeFileSync(join(cwd, ".sdd", "estado.json"), JSON.stringify({ pipeline_step: "idea" }));
      const r = forge(cwd, home, "aprobar", "spec");
      assert.match(r.salida, /No hay spec activa/);
      // Cada ruta remite a su primera orden, y las dos están en el perfil esencial
      assert.match(r.salida, /\/forge/);
      assert.doesNotMatch(r.salida, /\/sdd\./);
      writeFileSync(join(cwd, ".sdd", "sdd.config.yaml"), "ruta: tecnico\n");
      const tecnico = forge(cwd, home, "aprobar", "spec");
      assert.match(tecnico.salida, /No hay spec activa[\s\S]*\/sdd\.especificar/);
      assert.doesNotMatch(tecnico.salida, /\/sdd\.dise/);
    } finally { rmSync(cwd, { recursive: true, force: true }); rmSync(home, { recursive: true, force: true }); }
  });
});

import { ProjectMemory } from "../core/project-memory.js";
import { validateArtefacto, loadSchema } from "../core/schemas/index.js";

describe("2C: project-memory y esquema aceptan los dos nombres", () => {
  for (const campo of ["spec_activa", "especificacion_activa"]) {
    test(`summary() muestra la spec con ${campo}`, () => {
      const cwd = proyecto({ [campo]: ID });
      try {
        const r = new ProjectMemory(cwd).summary();
        assert.match(r, new RegExp(`Spec activa: ${ID}`));
      } finally { rmSync(cwd, { recursive: true, force: true }); }
    });
  }
  test("el esquema declara especificacion_activa como propiedad", () => {
    assert.ok(loadSchema("estado").properties.especificacion_activa);
    assert.equal(validateArtefacto("estado", { schemaVersion: "1.0", especificacion_activa: ID }).valid, true);
  });
});
