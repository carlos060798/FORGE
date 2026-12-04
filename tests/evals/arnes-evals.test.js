// @ts-check
/**
 * Spec 2026-12-04-evals-propias: CA-001-01, CA-001-02, CA-001-03, CA-002-01, CA-002-02, CA-002-03,
 * CA-003-01, CA-003-02, CA-003-03, CA-003-04, CA-004-01, CA-004-02, CA-004-03, CA-005-01, CA-005-02
 * El arnés de evals se comprueba sin modelo, sin red y sin entorno aislado: proveedores de mentira y el de pruebas.
 */
import { test, describe, after } from "node:test";
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { cargarTareas, validarConjunto } from "../../evals/arnes/conjunto.js";
import { ejecutarEvals } from "../../evals/arnes/ejecutar.js";
import { crearLineaBase, compararConBase, guardarLineaBase, nombreDeBase } from "../../evals/arnes/linea-base.js";
import { servidorFalso } from "../fixtures/proveedores/servidor-falso.js";
import { motivoDeOmision } from "../../scripts/copia-publica.mjs";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..", "..");
const CLI = join(RAIZ, "evals", "ejecutar.mjs");
const temporal = mkdtempSync(join(tmpdir(), "fragua-evals-test-"));
after(() => rmSync(temporal, { recursive: true, force: true }));

const TAREAS = cargarTareas();
const tarea = (/** @type {string} */ id) => {
  const t = TAREAS.find((x) => x.id === id);
  assert.ok(t, `no existe la tarea ${id}`);
  return t;
};
const ESTATICA = "spec-sin-tecnologias";
const EJECUTABLE = "gasto-consumo-invalido";

const SIN_CLAVES = { ANTHROPIC_API_KEY: "", CLAUDE_API_KEY: "", OPENAI_API_KEY: "", GEMINI_API_KEY: "", OLLAMA_BASE_URL: "", FRAGUA_LLM_PROVIDER: "", FORGE_LLM_PROVIDER: "" };
/** @param {string[]} args @param {Record<string, string>} [env] */
function cli(args, env = {}) {
  const { NODE_TEST_CONTEXT: _n, ...heredado } = process.env;
  return spawnSync(process.execPath, [CLI, ...args], { cwd: temporal, encoding: "utf8", timeout: 600_000, env: { ...heredado, ...SIN_CLAVES, ...env } });
}

/** Salida de un modelo con los archivos de una carpeta de la tarea. @param {{ ruta: string, contenido: string }[]} archivos */
const bloque = (archivos) => "```json\n" + JSON.stringify({ archivos }) + "\n```";

/**
 * Proveedor de mentira: no es el de pruebas (para el arnés es un modelo cualquiera) y cuesta el precio más caro conocido.
 * @param {(peticion: any, n: number) => any} responder
 */
function ficticio(responder) {
  /** @type {any[]} */
  const peticiones = [];
  return {
    nombre: "ficticio",
    peticiones,
    resolveModelId: (/** @type {string} */ a) => `ficticio-${a}`,
    async complete(/** @type {any} */ p) {
      peticiones.push(p);
      const r = await responder(p, peticiones.length);
      return { inputTokens: 100, outputTokens: 100, ...r };
    },
  };
}

describe("evals — el conjunto de tareas (HU-001)", () => {
  test("CA-001-01: entre 20 y 50 tareas, cada una con origen, instrucciones, archivos y calificador", (ctx) => {
    assert.ok(TAREAS.length >= 20 && TAREAS.length <= 50, `hay ${TAREAS.length}`);
    assert.deepEqual(validarConjunto(TAREAS, RAIZ), []);
    for (const t of TAREAS) {
      // Spec 2026-12-06-publicar-sin-enlaces-rotos, CA-001-05: en una copia pública el informe de origen puede no estar
      const omitido = motivoDeOmision(RAIZ, t.origen.archivo);
      if (omitido) ctx.diagnostic(`${t.id}: origen sin comprobar: ${omitido}`);
      else assert.ok(existsSync(join(RAIZ, t.origen.archivo)), `${t.id}: el origen ${t.origen.archivo} no existe`);
      assert.ok(existsSync(join(RAIZ, t.instrucciones)), `${t.id}: las instrucciones ${t.instrucciones} no existen`);
    }
    for (const prefijo of ["agents/", "commands/", "skills/"]) {
      assert.ok(TAREAS.some((t) => t.instrucciones.startsWith(prefijo)), `ninguna tarea mide ${prefijo}`);
    }
  });

  test("CA-001-02: todo calificador es un programa; no hay calificador de modelo", () => {
    for (const t of TAREAS) assert.ok(t.calificador.tipo === "estatico" || t.calificador.tipo === "ejecucion", t.id);
    assert.ok(TAREAS.some((t) => t.calificador.tipo === "estatico"));
    assert.ok(TAREAS.some((t) => t.calificador.tipo === "ejecucion"));
  });
});

describe("evals — autocomprobación con el proveedor de pruebas (HU-004)", () => {
  test("CA-001-03 y CA-004-01: todas las soluciones correctas pasan y las defectuosas fallan, sin claves", () => {
    const informe = join(temporal, "autoprueba.json");
    const r = cli(["--autoprueba", "--tope", "1", "--informe", informe]);
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.match(r.stdout, /AUTOCOMPROBACIÓN DEL ARNÉS/);
    assert.match(r.stdout, /no mide la calidad de ningún modelo/);
    const j = JSON.parse(readFileSync(informe, "utf8"));
    assert.equal(j.tipo, "autoprueba");
    assert.equal(j.proveedor, "stub");
    assert.equal(j.gasto.usd, 0);
    assert.equal(j.tareas.length, TAREAS.length);
    for (const t of j.tareas) {
      assert.equal(t.referencia, "pasa", `${t.id}: la solución correcta no pasa: ${t.detalle ?? ""}`);
      assert.equal(t.defectuosa, "falla", `${t.id}: la solución defectuosa no falla: ${t.detalle ?? ""}`);
    }
  });

  test("CA-003-03: calificar no deja nada en la zona temporal, aunque el código del intento cree carpetas", () => {
    const zona = mkdtempSync(join(temporal, "zona-"));
    const r = cli(["--autoprueba", "--tope", "1", "--solo", "despliegue-sin-borrar-estado,guardado-atomico,raiz-desde-subcarpeta"], { TEMP: zona, TMP: zona, TMPDIR: zona });
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.deepEqual(readdirSync(zona), []);
  });

  test("CA-004-02: sin --autoprueba el proveedor de pruebas no mide nada", () => {
    const r = cli(["--tope", "1"], { FRAGUA_LLM_PROVIDER: "stub", FORGE_LLM_PROVIDER: "stub" });
    assert.equal(r.status, 2, r.stdout + r.stderr);
    assert.match(r.stdout + r.stderr, /proveedor de pruebas/);
  });

  test("CA-004-03: de una autocomprobación no se guarda ni se compara una línea base", () => {
    for (const args of [["--guardar-linea-base"], ["--comparar", "x.json"]]) {
      const r = cli(["--autoprueba", "--tope", "1", ...args]);
      assert.equal(r.status, 2, args.join(" ") + r.stdout + r.stderr);
      assert.match(r.stdout + r.stderr, /línea base/);
    }
  });

  test("CA-004-03: crear una línea base desde un informe de autocomprobación es un error", async () => {
    const informe = await ejecutarEvals({ tareas: [tarea(ESTATICA)], tope: 1, autoprueba: true });
    assert.throws(() => crearLineaBase(informe), /línea base/);
  });
});

describe("evals — gasto acotado (HU-002)", () => {
  test("CA-002-01: sin tope válido no se ejecuta nada", async () => {
    for (const args of [["--autoprueba"], ["--autoprueba", "--tope", "0"], ["--autoprueba", "--tope", "-1"], ["--autoprueba", "--tope", "mucho"], ["--autoprueba", "--tope", "Infinity"]]) {
      const r = cli(args);
      assert.equal(r.status, 2, args.join(" ") + r.stdout);
      assert.match(r.stdout + r.stderr, /tope/);
    }
    const p = ficticio(() => ({ output: "" }));
    for (const tope of [undefined, 0, -1, NaN, Infinity]) {
      await assert.rejects(ejecutarEvals({ tareas: [tarea(ESTATICA)], tope: /** @type {any} */ (tope), proveedor: p }), /tope/);
    }
    assert.equal(p.peticiones.length, 0);
  });

  test("CA-002-02: no se inicia una llamada cuyo coste máximo no quepa en el tope", async () => {
    const p = ficticio(() => ({ output: bloque(tarea(ESTATICA).referencia) }));
    const r = await ejecutarEvals({ tareas: [tarea(ESTATICA)], tope: 0.001, intentos: 3, proveedor: p });
    assert.equal(p.peticiones.length, 0);
    assert.equal(r.completa, false);
    assert.equal(r.motivoParada, "tope");
    assert.equal(r.codigoSalida, 3);
  });

  test("CA-002-02: se detiene al llegar al tope y nunca lo sobrepasa", async () => {
    const p = ficticio(() => ({ output: bloque(tarea(ESTATICA).referencia), inputTokens: 1000, outputTokens: 1000 }));
    const r = await ejecutarEvals({ tareas: [tarea(ESTATICA)], tope: 0.2, intentos: 40, maxTokens: 1000, proveedor: p });
    assert.ok(p.peticiones.length >= 1 && p.peticiones.length < 40, `llamadas: ${p.peticiones.length}`);
    assert.ok(r.gasto.usd <= 0.2, `gasto ${r.gasto.usd}`);
    assert.equal(r.completa, false);
    assert.equal(r.motivoParada, "tope");
  });

  test("CA-002-03: una respuesta sin datos de consumo detiene la ejecución", async () => {
    const p = ficticio(() => ({ output: bloque(tarea(ESTATICA).referencia), inputTokens: undefined }));
    const r = await ejecutarEvals({ tareas: [tarea(ESTATICA)], tope: 5, intentos: 3, proveedor: p });
    assert.equal(p.peticiones.length, 1);
    assert.equal(r.motivoParada, "sin_consumo");
    assert.equal(r.completa, false);
  });
});

describe("evals — intentos y resultados (HU-003)", () => {
  test("CA-003-01: la proporción de aciertos sale de todos los intentos", async () => {
    const t = tarea(ESTATICA);
    const p = ficticio((_x, n) => ({ output: bloque(n % 2 === 1 ? t.referencia : t.defectuosa) }));
    const r = await ejecutarEvals({ tareas: [t], tope: 5, intentos: 4, proveedor: p });
    assert.equal(r.completa, true, JSON.stringify(r));
    assert.equal(r.codigoSalida, 0);
    assert.equal(r.tareas[0].intentos.length, 4);
    assert.equal(r.tareas[0].aciertos, 2);
    assert.equal(r.tareas[0].tasa, 0.5);
    assert.equal(r.total.tasa, 0.5);
    assert.equal(r.gasto.llamadas, 4);
    assert.ok(r.gasto.usd > 0);
    assert.equal(r.proveedor, "ficticio");
    assert.equal(r.modelo, "ficticio-medio");
  });

  test("CA-003-02: un fallo del proveedor no es un fallo del modelo y la ejecución queda incompleta", async () => {
    const p = ficticio(() => { throw new Error("503"); });
    const r = await ejecutarEvals({ tareas: [tarea(ESTATICA)], tope: 5, intentos: 10, proveedor: p });
    assert.equal(r.completa, false);
    assert.equal(r.motivoParada, "proveedor");
    assert.equal(r.codigoSalida, 3);
    assert.equal(r.total.intentos, 0, "los errores del proveedor no entran en la proporción");
    assert.equal(r.total.tasa, null);
    assert.ok(p.peticiones.length < 10);
  });

  test("CA-003-03: una escritura vetada hace fallar el intento y no sale de la copia desechable", async () => {
    const t = tarea(ESTATICA);
    const p = ficticio(() => ({ output: bloque([...t.referencia, { ruta: "../fuera.txt", contenido: "x" }, { ruta: ".sdd/estado.json", contenido: "{}" }]) }));
    const r = await ejecutarEvals({ tareas: [t], tope: 5, intentos: 1, proveedor: p, conservar: true });
    const i = r.tareas[0].intentos[0];
    assert.equal(i.estado, "falla");
    assert.equal(i.motivo, "escritura_rechazada");
    assert.equal(existsSync(join(dirname(/** @type {string} */ (i.carpeta)), "fuera.txt")), false);
    assert.equal(existsSync(join(/** @type {string} */ (i.carpeta), ".sdd", "estado.json")), false);
    rmSync(/** @type {string} */ (i.carpeta), { recursive: true, force: true });
  });

  test("CA-003-03: el informe no lleva secretos ni la salida del modelo sin redactar", async () => {
    const secreto = `sk-ant-api03-${"A1b2".repeat(12)}`;
    const p = ficticio(() => { throw new Error(`rechazada la clave ${secreto}`); });
    const r = await ejecutarEvals({ tareas: [tarea(ESTATICA)], tope: 5, intentos: 1, proveedor: p });
    assert.ok(!JSON.stringify(r).includes(secreto));
  });

  test("el modelo no recibe el calificador ni las soluciones", async () => {
    for (const t of TAREAS) {
      const p = ficticio(() => ({ output: "sin bloque" }));
      await ejecutarEvals({ tareas: [t], tope: 50, intentos: 1, proveedor: p, aislamiento: aislamientoFalso("pasa") });
      assert.equal(p.peticiones.length, 1, t.id);
      const visto = `${p.peticiones[0].systemPrompt}\n${p.peticiones[0].userPrompt}`;
      for (const f of [...t.calificador.archivos, ...t.referencia]) {
        const enProyecto = t.proyecto.some((x) => x.contenido === f.contenido);
        if (!enProyecto && f.contenido.length > 40) assert.ok(!visto.includes(f.contenido), `${t.id}: ${f.ruta} llegó al modelo`);
      }
    }
  });
});

/** @param {string} veredicto */
function aislamientoFalso(veredicto) {
  /** @type {any[]} */
  const llamadas = [];
  return {
    llamadas,
    disponible: async () => ({ ok: true }),
    verificar: async (/** @type {any} */ o) => { llamadas.push(o); return { veredicto, codigoPruebas: veredicto === "pasa" ? 0 : 1, motivo: null, salida: "" }; },
  };
}

describe("evals — el código de un modelo solo corre aislado (CA-003-04)", () => {
  test("la calificación por ejecución va al entorno aislado y su código de salida decide", async () => {
    const t = tarea(EJECUTABLE);
    for (const [veredicto, esperado] of [["pasa", "pasa"], ["falla", "falla"], ["sin_pruebas", "falla"]]) {
      const a = aislamientoFalso(veredicto);
      const r = await ejecutarEvals({ tareas: [t], tope: 5, intentos: 1, proveedor: ficticio(() => ({ output: bloque(t.defectuosa) })), aislamiento: a });
      assert.equal(a.llamadas.length, 1);
      assert.match(a.llamadas[0].comando, /^node --test calificador\//);
      assert.equal(r.tareas[0].intentos[0].estado, esperado, veredicto);
    }
  });

  test("sin entorno aislado se detiene antes de gastar y lo dice", async () => {
    const p = ficticio(() => ({ output: "" }));
    const a = { disponible: async () => ({ ok: false, error: "no hay motor de contenedores" }), verificar: async () => { throw new Error("no debía llamarse"); } };
    const r = await ejecutarEvals({ tareas: [tarea(EJECUTABLE)], tope: 5, proveedor: p, aislamiento: a });
    assert.equal(p.peticiones.length, 0);
    assert.equal(r.codigoSalida, 4);
    assert.equal(r.motivoParada, "aislamiento");
    assert.match(String(r.detalleParada), /contenedores/);
  });

  test("si el entorno falla a media ejecución el intento no cuenta como fallo del modelo", async () => {
    const t = tarea(EJECUTABLE);
    const r = await ejecutarEvals({ tareas: [t], tope: 5, intentos: 3, proveedor: ficticio(() => ({ output: bloque(t.referencia) })), aislamiento: aislamientoFalso("infraestructura") });
    assert.equal(r.codigoSalida, 4);
    assert.equal(r.total.intentos, 0);
    assert.equal(r.completa, false);
  });
});

describe("evals — línea base por versión y modelo (HU-005)", () => {
  /** @param {number} aciertos */
  async function informeCon(aciertos) {
    const t = tarea(ESTATICA);
    const p = ficticio((_x, n) => ({ output: bloque(n <= aciertos ? t.referencia : t.defectuosa) }));
    return ejecutarEvals({ tareas: [t], tope: 5, intentos: 3, proveedor: p });
  }

  test("CA-005-01: se guarda por versión, proveedor y modelo, y no se reemplaza sin pedirlo", async () => {
    const base = crearLineaBase(await informeCon(3));
    const version = JSON.parse(readFileSync(join(RAIZ, "package.json"), "utf8")).version;
    assert.equal(base.version, version);
    assert.equal(base.modelo, "ficticio-medio");
    assert.equal(base.proveedor, "ficticio");
    const nombre = nombreDeBase(base);
    assert.ok(nombre.includes(version) && nombre.includes("ficticio-medio"), nombre);
    const dir = join(temporal, "bases");
    const ruta = guardarLineaBase(base, dir);
    assert.deepEqual(readdirSync(dir), [nombre]);
    assert.throws(() => guardarLineaBase(base, dir), /ya existe/);
    guardarLineaBase(base, dir, { reemplazar: true });
    assert.equal(JSON.parse(readFileSync(ruta, "utf8")).tareas[ESTATICA].tasa, 1);
  });

  test("CA-005-01: una ejecución incompleta o parcial no sirve de línea base", async () => {
    const p = ficticio(() => { throw new Error("caído"); });
    const incompleta = await ejecutarEvals({ tareas: [tarea(ESTATICA)], tope: 5, proveedor: p });
    assert.throws(() => crearLineaBase(incompleta), /incompleta/);
  });

  test("CA-005-02: informa lo que empeora y lo que mejora, y lo no comparable", async () => {
    const buena = crearLineaBase(await informeCon(3));
    const mala = await informeCon(0);
    const c = compararConBase(mala, buena, { margen: 0.34 });
    assert.deepEqual(c.empeoran.map((x) => x.id), [ESTATICA]);
    assert.equal(c.hayRegresion, true);
    const al_reves = compararConBase(await informeCon(3), crearLineaBase(mala), { margen: 0.34 });
    assert.deepEqual(al_reves.mejoran.map((x) => x.id), [ESTATICA]);
    assert.equal(al_reves.hayRegresion, false);
    const cambiada = structuredClone(buena);
    cambiada.tareas[ESTATICA].huella = "otra";
    const d = compararConBase(mala, cambiada, { margen: 0.34 });
    assert.deepEqual(d.noComparables, [ESTATICA]);
    assert.equal(d.hayRegresion, false);
  });

  test("CA-005-02: con --comparar y una línea base ilegible no se ejecuta nada", () => {
    const rota = join(temporal, "rota.json");
    writeFileSync(rota, "{no es json");
    const r = cli(["--tope", "1", "--comparar", rota], { FRAGUA_LLM_PROVIDER: "openai", FORGE_LLM_PROVIDER: "openai", OPENAI_API_KEY: "de-mentira" });
    assert.equal(r.status, 2, r.stdout + r.stderr);
    assert.match(r.stdout + r.stderr, /línea base/);
  });
});

describe("evals — lista para un modelo real", () => {
  test("una medición completa por la línea de órdenes, contra un servidor local que imita la API de un proveedor", async () => {
    const t = tarea(ESTATICA);
    const servidor = await servidorFalso("openai", [{ texto: bloque(t.referencia), tokens: { prompt: 900, completion: 120 } }]);
    try {
      const informe = join(temporal, "medicion.json");
      const { NODE_TEST_CONTEXT: _n, ...heredado } = process.env;
      const env = { ...heredado, ...SIN_CLAVES, FRAGUA_LLM_PROVIDER: "openai", FORGE_LLM_PROVIDER: "openai", OPENAI_API_KEY: "clave-de-mentira", OPENAI_BASE_URL: servidor.url };
      const r = await new Promise((resolver) => {
        const p = spawn(process.execPath, [CLI, "--tope", "5", "--intentos", "2", "--solo", ESTATICA, "--informe", informe], { cwd: temporal, env, stdio: ["ignore", "pipe", "pipe"] });
        let texto = "";
        p.stdout.on("data", (d) => { texto += d; });
        p.stderr.on("data", (d) => { texto += d; });
        p.on("close", (codigo) => resolver({ codigo, texto }));
      });
      assert.equal(r.codigo, 0, r.texto);
      assert.match(r.texto, /Se va a gastar dinero real/);
      assert.equal(servidor.peticiones.length, 2);
      const j = JSON.parse(readFileSync(informe, "utf8"));
      assert.equal(j.tipo, "medicion");
      assert.equal(j.proveedor, "openai");
      assert.equal(j.completa, true);
      assert.equal(j.total.tasa, 1);
      assert.equal(j.gasto.llamadas, 2);
      assert.equal(j.gasto.tokensEntrada, 1800);
      assert.ok(j.gasto.usd > 0);
      assert.ok(!readFileSync(informe, "utf8").includes("clave-de-mentira"));
    } finally {
      await servidor.cerrar();
    }
  });
});
