// @ts-check
/**
 * Al cerrar una tarea con éxito, el ciclo escribe en .sdd/memoria/indice.jsonl una entrada por archivo
 * tocado con origen "ciclo". Es DETERMINISTA (ADR-77, decisión D4): no llama a ningún modelo, no gasta y
 * el texto sale de la descripción de la tarea (redactada y recortada), no de una salida de modelo.
 */
import "./helpers-sin-residuos.js";
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, linkSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { registrarMemoriaDeTarea, RESUMEN_MEMORIA_MAX } from "../core/ciclo/memoria-tarea.js";
import { POR_DEFECTO } from "../core/ciclo/config.js";
import { entradasQueTocan } from "../guardian/shared/memoria-consulta.js";
import { crearEnlace, noVerificado } from "./helpers-enlaces.js";

const indice = (cwd) => {
  const f = join(cwd, ".sdd", "memoria", "indice.jsonl");
  return existsSync(f) ? readFileSync(f, "utf8").trim().split("\n").filter(Boolean).map((l) => JSON.parse(l)) : [];
};

function entorno({ resultado = "exito", presupuesto = "ok", descripcion = "suma dos números" } = {}) {
  const cwd = mkdtempSync(join(tmpdir(), "forge-memtarea-"));
  const llamadas = /** @type {any[]} */ ([]);
  const eventos = /** @type {any[]} */ ([]);
  const estado = /** @type {any} */ ({
    cwd, taskId: "T1", runId: "R1", resultado,
    tarea: { id: "T1", agente: "desarrollador-backend", descripcion },
    implementacion: { archivos: [{ ruta: "src/a.js", sha256: "x" }, { ruta: "src/b.js", sha256: "y" }] },
    presupuesto: { tope_usd: 2, umbral_degradacion_usd: 1.5, gastado_usd: 0, estado: presupuesto },
  });
  const deps = {
    config: { ...POR_DEFECTO, motor: { ...POR_DEFECTO.motor } },
    log: { append: (type, payload) => eventos.push({ type, payload }) },
    // Si algo llamara a un modelo, la prueba lo vería: la memoria determinista no debe tocarlo
    llamar: async (p) => { llamadas.push(p); throw new Error("la memoria del ciclo no debe llamar a ningún modelo"); },
  };
  return { cwd, estado, deps, llamadas, eventos };
}

test("una entrada por archivo, con origen ciclo, tarea y la descripción de la tarea, sin llamar a ningún modelo", async () => {
  const { cwd, estado, deps, llamadas } = entorno();
  const r = await registrarMemoriaDeTarea(estado, deps);
  assert.equal(r.escritas, 2);
  assert.equal(llamadas.length, 0, "ninguna llamada a un modelo");
  const e = indice(cwd);
  assert.deepEqual(e.map((x) => [x.archivo, x.origen, x.tarea]), [["src/a.js", "ciclo", "T1"], ["src/b.js", "ciclo", "T1"]]);
  assert.match(e[0].resumen, /tocado por la tarea T1/);
  assert.match(e[0].resumen, /suma dos números/);
  assert.match(e[1].resumen, /suma dos números/);
  // La consulta lo devuelve como origen ciclo
  assert.equal(entradasQueTocan(cwd, { rutas: ["src/a.js"] })[0].origen, "ciclo");
});

test("el gasto de la sesión no cambia, ni siquiera con el presupuesto agotado: no cuesta nada", async () => {
  for (const presupuesto of ["ok", "agotado"]) {
    const { cwd, estado, deps, llamadas } = entorno({ presupuesto });
    const antes = JSON.stringify(estado.presupuesto);
    const r = await registrarMemoriaDeTarea(estado, deps);
    assert.equal(r.escritas, 2, presupuesto);
    assert.equal(JSON.stringify(estado.presupuesto), antes, "el estado del presupuesto sigue igual");
    assert.equal(llamadas.length, 0);
    assert.equal(indice(cwd).length, 2);
  }
});

test("no repite: una segunda llamada para la misma tarea no escribe", async () => {
  const { cwd, estado, deps } = entorno();
  await registrarMemoriaDeTarea(estado, deps);
  const r = await registrarMemoriaDeTarea(estado, deps);
  assert.equal(r.escritas, 0);
  assert.equal(indice(cwd).length, 2);
});

test("sin éxito, o sin archivos tocados: no escribe y no lanza", async () => {
  const sinExito = entorno({ resultado: "abortada" });
  assert.equal((await registrarMemoriaDeTarea(sinExito.estado, sinExito.deps)).escritas, 0);
  assert.equal(indice(sinExito.cwd).length, 0);
  const sinArchivos = entorno();
  sinArchivos.estado.implementacion = { archivos: [] };
  const r = await registrarMemoriaDeTarea(sinArchivos.estado, sinArchivos.deps);
  assert.equal(r.escritas, 0);
  assert.equal(r.motivo, "sin_archivos");
});

test("sin secretos y recortado: la descripción de la tarea se redacta y se limita", async () => {
  const largo = "x".repeat(5000);
  const { cwd, estado, deps } = entorno({ descripcion: `usa la clave sk-ant-api03-${"A".repeat(40)} ${largo}` });
  await registrarMemoriaDeTarea(estado, deps);
  const [a] = indice(cwd);
  assert.doesNotMatch(a.resumen, /sk-ant-api03-A{20}/);
  assert.ok(Buffer.byteLength(a.resumen) <= RESUMEN_MEMORIA_MAX);
  assert.equal(a.bytes, Buffer.byteLength(a.resumen, "utf8"));
});

test("una descripción vacía no impide la entrada (archivo y tarea bastan); con memoria_en_prompt: no, no se hace", async () => {
  const { cwd, estado, deps } = entorno({ descripcion: "" });
  await registrarMemoriaDeTarea(estado, deps);
  assert.match(indice(cwd)[1].resumen, /tocado por la tarea T1/);
  const otro = entorno();
  otro.deps.config.motor.memoria_en_prompt = "no";
  assert.equal((await registrarMemoriaDeTarea(otro.estado, otro.deps)).escritas, 0);
  assert.equal(indice(otro.cwd).length, 0);
});

test("el módulo no contiene ninguna llamada a un modelo (ADR-77)", () => {
  const fuente = readFileSync(new URL("../core/ciclo/memoria-tarea.js", import.meta.url), "utf8");
  assert.doesNotMatch(fuente, /deps\.llamar|modeloAlias|puedeLlamar|modeloEfectivo/);
});

// Revisión de seguridad 2026-12-05: un repositorio ajeno puede versionar un enlace en .sdd/memoria; no se escribe a través de él
test("indice.jsonl como enlace a un archivo de fuera: no se escribe en el archivo ajeno", async (t) => {
  const { cwd, estado, deps } = entorno();
  const fuera = mkdtempSync(join(tmpdir(), "forge-memtarea-fuera-"));
  const victima = join(fuera, "del-usuario.txt");
  writeFileSync(victima, "intacto\n");
  mkdirSync(join(cwd, ".sdd", "memoria"), { recursive: true });
  const e = crearEnlace(victima, join(cwd, ".sdd", "memoria", "indice.jsonl"), "archivo");
  if (!e.creado) return noVerificado(t, "no se pueden crear enlaces simbólicos de archivo");
  const r = await registrarMemoriaDeTarea(estado, deps);
  assert.equal(readFileSync(victima, "utf8"), "intacto\n");
  assert.notEqual(r.escritas, 2);
});

test(".sdd/memoria como enlace o unión a una carpeta de fuera: no se escribe allí", async () => {
  const { cwd, estado, deps } = entorno();
  const fuera = mkdtempSync(join(tmpdir(), "forge-memtarea-fuera-"));
  mkdirSync(join(cwd, ".sdd"), { recursive: true });
  const e = crearEnlace(fuera, join(cwd, ".sdd", "memoria"), "dir");
  assert.ok(e.creado, "las uniones siempre se pueden crear");
  const r = await registrarMemoriaDeTarea(estado, deps);
  assert.equal(existsSync(join(fuera, "indice.jsonl")), false);
  assert.notEqual(r.escritas, 2);
});

// Verificación de seguridad 2026-12-05, N5: un enlace DURO tampoco es un archivo del proyecto; no se escribe a través de él
test("indice.jsonl como enlace duro a un archivo de fuera: no se escribe en el archivo ajeno", async (t) => {
  const { cwd, estado, deps } = entorno();
  const fuera = mkdtempSync(join(tmpdir(), "forge-memtarea-fuera-"));
  const victima = join(fuera, "del-usuario.txt");
  writeFileSync(victima, "intacto\n");
  mkdirSync(join(cwd, ".sdd", "memoria"), { recursive: true });
  try { linkSync(victima, join(cwd, ".sdd", "memoria", "indice.jsonl")); } catch { return noVerificado(t, "no se pueden crear enlaces duros aquí"); }
  const r = await registrarMemoriaDeTarea(estado, deps);
  assert.equal(readFileSync(victima, "utf8"), "intacto\n", "escribió en el archivo ajeno por el enlace duro");
  assert.equal(r.escritas, 0);
});

test("un indice.jsonl corriente (un solo enlace) sigue recibiendo la entrada", async () => {
  const { cwd, estado, deps } = entorno();
  mkdirSync(join(cwd, ".sdd", "memoria"), { recursive: true });
  writeFileSync(join(cwd, ".sdd", "memoria", "indice.jsonl"), "");
  const r = await registrarMemoriaDeTarea(estado, deps);
  assert.equal(r.escritas, 2);
});
