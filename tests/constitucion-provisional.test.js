// @ts-check
/**
 * Sin constitución, /sdd.especificar crea una provisional (borrador, sin ratificar) y sigue; no simula ratificación.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, copyFileSync, readFileSync, existsSync, rmSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
import { ROOT } from "./helpers.js";

const cmd = readFileSync(join(ROOT, "commands", "sdd.especificar.md"), "utf8").split(String.fromCharCode(13)).join("");
const bloque = cmd.match(/```bash\n([\s\S]*?)```/)[1];
// Solo el tramo de comprobación de la constitución.
const tramo = bloque.slice(bloque.indexOf("# Verificar prerequisitos"), bloque.indexOf("cat .sdd/memoria/constitucion.md"));

test("el comando ya no aborta por falta de constitución", () => {
  assert.doesNotMatch(tramo, /exit 1/);
  assert.doesNotMatch(tramo, /ejecuta \/sdd\.constitucion primero/);
  assert.match(tramo, /BORRADOR — sin ratificar/);
  assert.match(cmd, /constituci[oó]n provisional/i);
});

test("ejecutado en un proyecto nuevo, copia la plantilla marcada y deja [FECHA_RATIFICACION] intacta", (t) => {
  const bash = spawnSync("bash", ["-c", "echo ok"], { encoding: "utf8" });
  if (bash.status !== 0) return t.skip("no hay bash");
  const cwd = mkdtempSync(join(tmpdir(), "forge-const-"));
  try {
    mkdirSync(join(cwd, ".sdd", "plantillas"), { recursive: true });
    mkdirSync(join(cwd, ".sdd", "memoria"), { recursive: true });
    copyFileSync(join(ROOT, "plantillas", "constitucion.md"), join(cwd, ".sdd", "plantillas", "constitucion.md"));
    const r = spawnSync("bash", ["-c", tramo], { cwd, encoding: "utf8" });
    assert.equal(r.status, 0, r.stderr);
    const f = join(cwd, ".sdd", "memoria", "constitucion.md");
    assert.ok(existsSync(f));
    const txt = readFileSync(f, "utf8");
    assert.equal(txt.split("\n")[0], "> Estado: BORRADOR — sin ratificar");
    assert.ok(txt.includes("[FECHA_RATIFICACION]"));
    assert.match(r.stdout, /provisional/i);
  } finally { rmSync(cwd, { recursive: true, force: true }); }
});

test("si ya existe la constitución, no se toca", (t) => {
  const bash = spawnSync("bash", ["-c", "echo ok"], { encoding: "utf8" });
  if (bash.status !== 0) return t.skip("no hay bash");
  const cwd = mkdtempSync(join(tmpdir(), "forge-const-"));
  try {
    mkdirSync(join(cwd, ".sdd", "memoria"), { recursive: true });
    const f = join(cwd, ".sdd", "memoria", "constitucion.md");
    spawnSync("bash", ["-c", "printf 'propia' > .sdd/memoria/constitucion.md"], { cwd });
    spawnSync("bash", ["-c", tramo], { cwd });
    assert.equal(readFileSync(f, "utf8"), "propia");
  } finally { rmSync(cwd, { recursive: true, force: true }); }
});
