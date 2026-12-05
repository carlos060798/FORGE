// @ts-check
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile as leerAbs, ROOT } from "./helpers.js";
import { join } from "node:path";
const readFile = (f) => leerAbs(join(ROOT, f));

test("sdd.ayuda.md no ofrece /sdd.implementar T003 ni el modo prototipo «sin revisores»", () => {
  const t = readFile("commands/sdd.ayuda.md");
  assert.doesNotMatch(t, /\/sdd\.implementar T003/);
  assert.doesNotMatch(t, /prototipo=sin revisores/);
});

test("los comandos y skills que leen la spec activa conocen los dos nombres", () => {
  for (const f of ["commands/sdd.construir.md", "commands/sdd.exportar.md", "commands/sdd.md", "skills/mejorar-prompt/SKILL.md"]) {
    const t = readFile(f);
    assert.match(t, /especificacion_activa/, f);
    assert.match(t, /spec_activa/, f);
  }
});
