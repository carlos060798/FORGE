// @ts-check
/** E1-11: el nodo recuperador no hacía nada que `qa` y `coder` no rehicieran. Se retira; un punto de guardado antiguo que lo nombra se reanuda. */

import { test } from "node:test";
import assert from "node:assert/strict";

import { transicion } from "../core/ciclo/grafo.js";
import { NODOS } from "../core/ciclo/nodos.js";
import { ejecutarGrafo } from "../core/ciclo/motores/propio.js";
import { estadoInicial } from "../core/ciclo/estado.js";

const estado = () => estadoInicial(/** @type {any} */ ({ id: "T1", agente: "desarrollador-backend" }), { runId: "r1", cwd: "." });

test("tras planificar se pasa a las pruebas y no existe el nodo", () => {
  assert.equal(transicion("planner", estado()).siguiente, "qa");
  assert.equal("retriever" in NODOS, false);
});

test("un punto guardado que seguía en «retriever» se reanuda en las pruebas", async () => {
  /** @type {string[]} */ const hechos = [];
  const nodos = { qa: async () => { hechos.push("qa"); return { revision: { motivo: "perfil", reanudarEn: "qa" }, resultado: "revision_pendiente" }; } };
  await ejecutarGrafo({ estado: estado(), desde: "retriever", nodos, deps: { log: { append: () => {} }, config: {} }, guardador: /** @type {any} */ ({ guardar: () => {} }) });
  assert.deepEqual(hechos, ["qa"]);
});
