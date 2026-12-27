// @ts-check
/**
 * CA-001-03 (E2-01) en modo por turnos: el mismo rechazo de escritura dos veces seguidas detiene la tarea sin pagar otro
 * turno, también al reanudar desde el diario.
 */
import "./helpers-sin-residuos.js";
import { test, describe } from "node:test";
import assert from "node:assert/strict";

import { proyecto, ejecutarRol } from "./helpers-contexto.js";
import { coder } from "../core/ciclo/nodos.js";

let ids = 0;
const uso = (/** @type {string} */ nombre, /** @type {any} */ entrada) => ({ contenido: [{ tipo: "uso_herramienta", id: `u${++ids}`, nombre, entrada }] });
const escribe = (/** @type {string} */ ruta) => uso("editar", { ruta, contenido: "export const a = 1;\n" });
const VETADO = () => escribe(".env");
const LEE = () => uso("listar", {});
const FIN = { contenido: [{ tipo: "texto", texto: "He terminado." }] };
const CORTE = "corte";

/**
 * Un proveedor falso que cuenta lo que se paga, con su diario: lo ya anotado se reproduce sin pagar.
 * @param {any[]} guion
 */
function proveedor(guion) {
  /** @type {Map<string, any>} */ const notas = new Map();
  const p = {
    /** @type {any[]} */ pagadas: [], guion: [...guion], notas,
    deps: {
      diario: { obtener: (/** @type {string} */ c) => notas.get(c), anotar: (/** @type {string} */ c, /** @type {any} */ v) => notas.set(c, JSON.parse(JSON.stringify(v))), claves: () => [...notas.keys()] },
      admiteHerramientas: () => true,
      conversar: async (/** @type {any} */ q) => {
        if (notas.has(q.clave)) return { ...notas.get(q.clave), delDiario: true };
        const paso = p.guion.shift();
        if (paso === CORTE) throw new Error("CORTE");
        assert.ok(paso, "se pagó un turno de más");
        p.pagadas.push(JSON.parse(JSON.stringify(q.mensajes)));
        const r = { ok: true, stopReason: paso.contenido.some((/** @type {any} */ b) => b.tipo === "uso_herramienta") ? "herramientas" : "fin", inputTokens: 1, outputTokens: 1, modelo: "claude-sonnet-4-6", proveedor: "anthropic", ...paso };
        notas.set(q.clave, r);
        return r;
      },
    },
  };
  return p;
}

const correr = (/** @type {ReturnType<typeof proveedor>} */ p, cwd = proyecto()) => ejecutarRol("coder", cwd, {}, { motor: { implementador: "turnos" }, extra: p.deps });
const pausa = (/** @type {any} */ r) => String(r.revision?.detalle ?? "");

describe("CA-001-03: el rechazo repetido en modo por turnos", () => {
  test("dos turnos con el mismo rechazo: no se paga el tercero y la pausa dice archivo, motivo y qué hacer", async () => {
    const p = proveedor([VETADO(), VETADO(), VETADO()]);
    const { parcial } = await correr(p);
    assert.equal(p.pagadas.length, 2);
    assert.equal(parcial.revision.motivo, "salida_invalida");
    assert.match(pausa(parcial), /2 veces seguidas: \.env \(ruta_vetada\)[^]*Qué hacer[^]*continuar/);
    assert.deepEqual([parcial.rechazo.veces, parcial.rechazo.avisado], [2, true]);
  });

  test("leer entre medias no lo olvida; escribir bien sí", async () => {
    const lee = proveedor([VETADO(), LEE(), VETADO(), FIN]);
    assert.match(pausa((await correr(lee)).parcial), /ruta_vetada/);
    assert.equal(lee.pagadas.length, 3);
    const bien = proveedor([VETADO(), escribe("src/a.js"), VETADO(), FIN]);
    const { parcial } = await correr(bien);
    assert.equal(bien.pagadas.length, 4);
    assert.equal(parcial.revision, undefined);
    assert.equal(parcial.rechazo.veces, 1);
  });

  test("un fragmento que no encaja no es un rechazo de escritura: el modelo puede volver a intentarlo", async () => {
    const falla = () => uso("editar", { ruta: "src/no.js", buscar: "x", reemplazar: "y" });
    const p = proveedor([falla(), falla(), escribe("src/a.js"), FIN]);
    const { parcial } = await correr(p, proyecto({ "src/no.js": "z\n" }));
    assert.equal(p.pagadas.length, 4);
    assert.equal(parcial.revision, undefined);
  });

  test("con algo ya escrito se prueban los cambios, y el intento siguiente se detiene sin pagar", async () => {
    const p = proveedor([escribe("src/a.js"), VETADO(), VETADO(), VETADO()]);
    const { parcial, estado } = await correr(p);
    assert.equal(p.pagadas.length, 3);
    assert.equal(parcial.revision, undefined);
    assert.deepEqual([parcial.rechazo.veces, parcial.rechazo.avisado], [2, undefined]);

    const otro = proveedor([VETADO()]);
    const deps = /** @type {any} */ (await depsDe(otro));
    const dos = await coder(/** @type {any} */ ({ ...estado, ...parcial, iteracion: 1 }), deps);
    assert.equal(otro.pagadas.length, 0);
    assert.match(pausa(dos), /ruta_vetada/);

    // «continuar»: un intento más; repetir cuesta un turno, no dos
    const tres = proveedor([VETADO(), VETADO()]);
    const r = await coder(/** @type {any} */ ({ ...estado, ...parcial, ...dos, revision: null, iteracion: 2 }), /** @type {any} */ (await depsDe(tres)));
    assert.equal(tres.pagadas.length, 1);
    assert.match(pausa(r), /3 veces/);
    assert.match(String(tres.pagadas[0][0].contenido), /se rechazó[^]*\.env: ruta_vetada/);
  });

  test("al reanudar tras un corte la conversación es la misma y no se repaga", async () => {
    const cwd = proyecto();
    const p = proveedor([uso("editar", { ruta: ".env", contenido: "a\n" }), CORTE, uso("editar", { ruta: ".env", contenido: "a\n" })]);
    await assert.rejects(correr(p, cwd), /CORTE/);
    const { parcial } = await correr(p, cwd);
    assert.equal(p.pagadas.length, 2);
    assert.deepEqual(p.pagadas[1][0], p.pagadas[0][0], "el primer mensaje es el mismo");
    assert.match(pausa(parcial), /2 veces/);
    // Otro corte antes de guardar el punto: todo sale del diario y se detiene en el mismo sitio
    const otra = await correr(p, cwd);
    assert.equal(p.pagadas.length, 2);
    assert.equal(pausa(otra.parcial), pausa(parcial));
  });

  test("un diario anterior que ya pagó turnos después del repetido se reproduce entero", async () => {
    const p = proveedor([]);
    const antes = [VETADO(), VETADO(), escribe("src/a.js"), FIN];
    antes.forEach((r, i) => p.notas.set(`turno:0:${i + 1}`, { ok: true, stopReason: i < 3 ? "herramientas" : "fin", inputTokens: 1, outputTokens: 1, modelo: "claude-sonnet-4-6", proveedor: "anthropic", ...r }));
    const { parcial } = await correr(p);
    assert.equal(p.pagadas.length, 0);
    assert.equal(parcial.revision, undefined);
    assert.deepEqual(parcial.implementacion.archivos.map((/** @type {any} */ a) => a.ruta), ["src/a.js"]);
  });
});

/** Las dependencias de `ejecutarRol` para volver a llamar al nodo con otro estado. @param {ReturnType<typeof proveedor>} p */
async function depsDe(p) {
  const { POR_DEFECTO } = await import("../core/ciclo/config.js");
  const { crearRecuperador } = await import("../core/recuperacion/recuperador.js");
  return {
    config: { ...POR_DEFECTO, motor: { ...POR_DEFECTO.motor, implementador: "turnos" } }, aliasDe: () => "sonnet", testCmd: "node --test",
    recuperar: crearRecuperador("archivos"), respaldo: { registrar: () => {} }, log: { append: () => {} },
    runner: { test: async () => ({ exitCode: 1, stdout: "", stderr: "", timedOut: false, infraError: false, durationMs: 1 }) }, ...p.deps,
  };
}
