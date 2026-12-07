// @ts-check
/**
 * Compactación del historial y memoria en el primer mensaje del implementador por turnos
 * (spec 2026-12-06-agnosticismo-y-contexto-medible, CA-004 y CA-005). Proveedor guionizado.
 */
import "./helpers-sin-residuos.js";
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { POR_DEFECTO } from "../core/ciclo/config.js";
import { coderPorTurnos } from "../core/ciclo/turnos.js";
import { crearHerramientasCoder } from "../core/ciclo/herramientas-coder.js";
import { comprobarConversacion } from "../core/llm-providers/stub-provider.js";

const MODELO = "claude-sonnet-4-6";
let ids = 0;
const uso = (nombre, entrada = {}) => ({ tipo: "uso_herramienta", id: `c_${++ids}`, nombre, entrada });
const pide = (...u) => ({ contenido: [{ tipo: "texto", texto: "Sigo." }, ...u] });
const TERMINA = { contenido: [{ tipo: "texto", texto: "He terminado." }] };

function diarioEnMemoria() {
  const m = new Map();
  return { obtener: (c) => m.get(c), anotar: (c, v) => m.set(c, structuredClone(v)), claves: () => [...m.keys()], m };
}

/** Un proyecto con un archivo grande y un `conversar` que, como el real, devuelve lo anotado en el diario sin pagar. */
function entorno({ turnos, resumen = { contenido: [{ tipo: "texto", texto: "Se leyó grande.js dos veces." }] }, motor = {}, diario = diarioEnMemoria(), memoria = null, tope = 2 }) {
  const cwd = mkdtempSync(join(tmpdir(), "forge-compact-"));
  mkdirSync(join(cwd, "src"), { recursive: true });
  writeFileSync(join(cwd, "package.json"), "{}");
  writeFileSync(join(cwd, "src", "grande.js"), "export const x = 1;\n".repeat(200));
  if (memoria) { mkdirSync(join(cwd, ".sdd", "memoria"), { recursive: true }); writeFileSync(join(cwd, ".sdd", "memoria", "indice.jsonl"), memoria.map((x) => JSON.stringify(x)).join("\n") + "\n"); }
  const e = { cwd, diario, pedidas: /** @type {any[]} */ ([]), vistas: /** @type {any[]} */ ([]), eventos: /** @type {any[]} */ ([]), guion: [...turnos] };
  const deps = {
    config: { ...POR_DEFECTO, motor: { ...POR_DEFECTO.motor, ...motor } },
    aliasDe: () => "sonnet",
    log: { append: (type, payload) => e.eventos.push({ type, payload }) },
    diario,
    vetadas: [],
    respaldo: { registrar: () => {} },
    runner: { test: async () => ({ exitCode: 0, stdout: "", stderr: "" }) },
    admiteHerramientas: () => true,
    conversar: async (p) => {
      if (!p.clave.endsWith(":resumen")) e.vistas.push(JSON.stringify(p.mensajes));
      const previa = diario.obtener(p.clave);
      if (previa) return { ...previa, delDiario: true };
      comprobarConversacion(p.mensajes);
      e.pedidas.push(structuredClone(p));
      const paso = p.clave.endsWith(":resumen") ? resumen : e.guion.shift();
      if (paso === undefined) throw new Error("guion agotado");
      const r = { ok: true, stopReason: "fin", inputTokens: 1000, outputTokens: 50, modelo: MODELO, proveedor: "anthropic", ...(typeof paso === "function" ? paso() : paso) };
      if (r.ok) diario.anotar(p.clave, r);
      return r;
    },
  };
  const estado = {
    iteracion: 1, taskId: "T1", cwd,
    tarea: { id: "T1", agente: "desarrollador-backend", descripcion: "cambia x", archivos: ["src/grande.js"], cas: [] },
    plan: null, pruebas: { archivos: [], comando: "" }, implementacion: { archivos: [] }, ejecuciones: [],
    presupuesto: { tope_usd: tope, umbral_degradacion_usd: 1.5, gastado_usd: 0, estado: "ok" },
  };
  const ayudas = { seccionPlan: () => "", leerPruebas: () => "", seccionProyecto: () => "", seccionMapa: () => "", pedirRevision: (m) => ({ revision: m }) };
  return { e, correr: () => coderPorTurnos(/** @type {any} */ (structuredClone(estado)), deps, ayudas) };
}

const LEER = () => pide(uso("leer_archivo", { ruta: "src/grande.js" }));
const GUION = () => [LEER(), LEER(), LEER(), pide(uso("listar", {})), TERMINA];
const MOTOR = { compactacion_umbral_bytes: 8000, compactacion_conservar_turnos: 1 };

test("con el historial por encima del umbral se pide un resumen y la conversación sigue siendo válida", async () => {
  const { e, correr } = entorno({ turnos: GUION(), motor: MOTOR });
  await correr();
  const resumenes = e.pedidas.filter((p) => p.clave.endsWith(":resumen"));
  assert.ok(resumenes.length >= 1);
  assert.deepEqual(resumenes[0].herramientas, []);
  const tras = e.pedidas.find((p) => !p.clave.endsWith(":resumen") && /Resumen de tus turnos anteriores/.test(p.mensajes[0].contenido));
  assert.ok(tras, "un turno posterior recibe la conversación compactada");
  assert.match(tras.mensajes[0].contenido, /Se leyó grande.js dos veces/);
  const ev = e.eventos.find((x) => x.type === "ciclo:compactacion");
  assert.ok(ev && ev.payload.bytes_despues < ev.payload.bytes_antes);
  assert.ok(e.diario.claves().some((c) => c.endsWith(":compactado")));
});

test("al reanudar desde el diario la conversación es idéntica byte a byte y no se paga nada", async () => {
  const a = entorno({ turnos: GUION(), motor: MOTOR });
  await a.correr();
  assert.ok(a.e.diario.claves().some((c) => c.endsWith(":compactado")));
  const b = entorno({ turnos: [], motor: MOTOR, diario: a.e.diario });
  await b.correr();
  assert.equal(b.e.pedidas.length, 0);
  assert.equal(b.e.vistas.length, a.e.vistas.length);
  for (let i = 0; i < a.e.vistas.length; i++) assert.equal(b.e.vistas[i], a.e.vistas[i], `vista ${i}`);
});

test("si el resumen falla no se compacta, no se pierde nada y se anota por qué", async () => {
  const { e, correr } = entorno({ turnos: GUION(), motor: MOTOR, resumen: { ok: false, error: "caído" } });
  await correr();
  assert.ok(e.eventos.some((x) => x.type === "ciclo:compactacion_omitida"));
  assert.ok(!e.eventos.some((x) => x.type === "ciclo:compactacion"));
  const ultima = e.pedidas.filter((p) => !p.clave.endsWith(":resumen")).at(-1);
  assert.equal(ultima.mensajes.length, 1 + 2 * 4);
});

test("con compactacion: no no hay llamadas extra", async () => {
  const { e, correr } = entorno({ turnos: GUION(), motor: { ...MOTOR, compactacion: "no" } });
  await correr();
  assert.equal(e.pedidas.length, 5);
  assert.ok(!e.pedidas.some((p) => p.clave.endsWith(":resumen")));
});

const ENTRADA = { ts: Date.now() - 1000, fecha: "2026-12-04", agente: "tester", archivo: "src/grande.js", resumen: "x debe seguir siendo exportada" };

test("el primer mensaje lleva la memoria que toca la tarea, como dato no confiable y con tope", async () => {
  const { e, correr } = entorno({ turnos: [TERMINA], memoria: [ENTRADA, { ...ENTRADA, archivo: "otro.js", resumen: "NO DEBE SALIR" }], motor: { memoria_max_bytes: 4096 } });
  await correr();
  const primero = e.pedidas[0].mensajes[0].contenido;
  assert.match(primero, /## Memoria del proyecto/);
  assert.match(primero, /x debe seguir siendo exportada/);
  assert.match(primero, /<<<.*inicio · memoria del proyecto/);
  assert.doesNotMatch(primero, /NO DEBE SALIR/);
});

test("memoria_en_prompt: no o tope 0 dejan el primer mensaje sin memoria", async () => {
  for (const motor of [{ memoria_en_prompt: "no" }, { memoria_max_bytes: 0 }]) {
    const { e, correr } = entorno({ turnos: [TERMINA], memoria: [ENTRADA], motor });
    await correr();
    assert.doesNotMatch(e.pedidas[0].mensajes[0].contenido, /Memoria del proyecto/);
  }
});

test("el implementador no puede escribir la memoria con sus herramientas", async () => {
  const cwd = mkdtempSync(join(tmpdir(), "forge-compact-"));
  const h = crearHerramientasCoder({ cwd, vetadas: [], pruebas: [], respaldo: { registrar: () => {} }, runner: /** @type {any} */ ({}), log: { append: () => {} }, taskId: "T" });
  const r = await h.ejecutar("editar", { ruta: ".sdd/memoria/indice.jsonl", contenido: "{}\n" });
  assert.equal(r.error, true);
});

// C2-05 (CA-004-04): muchas compactaciones seguidas no hacen crecer el primer mensaje
test("con muchas compactaciones seguidas el primer mensaje tiene techo y reanudar da lo mismo", async () => {
  const resumenGrande = (i) => ({ contenido: [{ tipo: "texto", texto: `Resumen ${i}: ` + "r".repeat(15_000) }] });
  let n = 0;
  const guion = () => [...Array.from({ length: 14 }, () => LEER()), TERMINA];
  const motor = { compactacion_umbral_bytes: 8000, compactacion_conservar_turnos: 1 };
  // El resumen es el mismo tamaño en cada compactación: lo que crezca será por acumulación
  const a = entorno({ turnos: guion(), motor, resumen: { get contenido() { return resumenGrande(++n).contenido; } } });
  await a.correr();
  const compactaciones = a.e.eventos.filter((x) => x.type === "ciclo:compactacion");
  assert.ok(compactaciones.length >= 5, `compactaciones: ${compactaciones.length}`);
  const normales = a.e.pedidas.filter((p) => !p.clave.endsWith(":resumen"));
  const tamanos = normales.map((p) => Buffer.byteLength(p.mensajes[0].contenido, "utf8"));
  const base = Buffer.byteLength(normales[0].mensajes[0].contenido, "utf8");
  const techo = base + 16384 + 1024;
  for (const t of tamanos) assert.ok(t <= techo, `primer mensaje ${t} bytes, techo ${techo}`);
  for (const x of compactaciones) assert.ok(x.payload.bytes_primer_mensaje <= techo);
  // Solo hay UN resumen en el primer mensaje del último turno
  assert.equal((normales.at(-1).mensajes[0].contenido.match(/## Resumen de tus turnos anteriores/g) ?? []).length, 1);
  // Cada petición de resumen lleva el resumen anterior para integrarlo
  const resumenes = a.e.pedidas.filter((p) => p.clave.endsWith(":resumen"));
  assert.doesNotMatch(resumenes[0].mensajes[0].contenido, /Resumen anterior/);
  assert.match(resumenes[1].mensajes[0].contenido, /Resumen anterior/);
  // Reanudar desde el diario: misma conversación byte a byte, sin pedir nada
  const b = entorno({ turnos: [], motor, diario: a.e.diario });
  await b.correr();
  assert.equal(b.e.pedidas.length, 0);
  assert.equal(b.e.vistas.length, a.e.vistas.length);
  for (let i = 0; i < a.e.vistas.length; i++) assert.equal(b.e.vistas[i], a.e.vistas[i], `vista ${i}`);
});

// C2-02 (CA-006-03): cada turno deja en el registro el historial que envía, para poder medirlo
test("cada turno anota ciclo:historial con los bytes enviados, y la compactación los baja", async () => {
  const { e, correr } = entorno({ turnos: GUION(), motor: MOTOR });
  await correr();
  const h = e.eventos.filter((x) => x.type === "ciclo:historial");
  assert.equal(h.length, e.pedidas.filter((p) => !p.clave.endsWith(":resumen")).length, "uno por turno pedido");
  assert.deepEqual(h.map((x) => x.payload.turno), h.map((_, i) => i + 1));
  for (const x of h) assert.ok(x.payload.bytes > 0 && x.payload.bytes_primer_mensaje > 0 && x.payload.bytes >= x.payload.bytes_primer_mensaje);
  const compactacion = e.eventos.find((x) => x.type === "ciclo:compactacion");
  assert.ok(compactacion);
  const antes = h.find((x) => x.payload.turno === compactacion.payload.turno);
  assert.equal(antes.payload.bytes, compactacion.payload.bytes_despues, "el historial del turno es el ya compactado");
});
