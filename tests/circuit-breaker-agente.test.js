// @ts-check
/**
 * Spec 2026-12-01-pruebas-que-detectan-2, CA-001-01: el interruptor de circuito por agente (`CircuitBreaker`).
 * El barrido de mutaciones V2 mostró que nadie probaba el estado «medio abierto» ni que un circuito abierto siga negando antes
 * del tiempo de espera. El reloj se simula sustituyendo `Date.now`: ninguna prueba duerme.
 */
import { test, describe, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import { CircuitBreaker } from "../core/execution-context.js";

const ESPERA_MS = 30_000;
const AGENTE = "coder";

const relojReal = Date.now;
let ahora = 1_700_000_000_000;
beforeEach(() => { ahora = 1_700_000_000_000; Date.now = () => ahora; });
afterEach(() => { Date.now = relojReal; });

/** Abre el circuito del agente con los fallos que hagan falta. */
function abrir(/** @type {CircuitBreaker} */ cb, /** @type {string} */ agente = AGENTE) {
  for (let i = 0; i < cb.maxFallos; i++) cb.registrarFalloAgente(agente);
  return cb.estadoAgente(agente);
}

describe("circuito por agente: cerrado y apertura", () => {
  test("un agente sin historial puede ejecutar y un fallo por debajo del umbral lo deja cerrado", () => {
    const cb = new CircuitBreaker({ maxFallosConsecutivos: 3 });
    assert.equal(cb.puedeEjecutarAgente(AGENTE), true);
    cb.registrarFalloAgente(AGENTE);
    cb.registrarFalloAgente(AGENTE);
    assert.equal(cb.estadoAgente(AGENTE).state, "closed");
    assert.equal(cb.puedeEjecutarAgente(AGENTE), true);
  });

  test("al llegar al umbral de fallos se abre, anota cuándo y deja de dejar pasar", () => {
    const cb = new CircuitBreaker({ maxFallosConsecutivos: 2 });
    const e = abrir(cb);
    assert.equal(e.state, "open");
    assert.equal(e.openedAt, ahora);
    assert.equal(cb.puedeEjecutarAgente(AGENTE), false);
  });
});

describe("circuito por agente: abierto, medio abierto y cierre", () => {
  test("abierto sigue negando antes del tiempo de espera, también un instante antes", () => {
    const cb = new CircuitBreaker({ maxFallosConsecutivos: 2 });
    abrir(cb);
    ahora += 1;
    assert.equal(cb.puedeEjecutarAgente(AGENTE), false, "1 ms después sigue abierto");
    ahora += ESPERA_MS - 2;
    assert.equal(cb.puedeEjecutarAgente(AGENTE), false, "un milisegundo antes del límite sigue abierto");
    assert.equal(cb.estadoAgente(AGENTE).state, "open", "negar no cambia el estado");
  });

  test("al cumplirse el tiempo de espera pasa a medio abierto y deja pasar una llamada de prueba", () => {
    const cb = new CircuitBreaker({ maxFallosConsecutivos: 2 });
    abrir(cb);
    ahora += ESPERA_MS;
    assert.equal(cb.puedeEjecutarAgente(AGENTE), true);
    assert.equal(cb.estadoAgente(AGENTE).state, "half_open");
  });

  test("medio abierto deja pasar (no se queda negando)", () => {
    const cb = new CircuitBreaker({ maxFallosConsecutivos: 2 });
    abrir(cb);
    ahora += ESPERA_MS;
    cb.puedeEjecutarAgente(AGENTE);
    assert.equal(cb.estadoAgente(AGENTE).state, "half_open");
    assert.equal(cb.puedeEjecutarAgente(AGENTE), true, "una segunda consulta en medio abierto también pasa");
  });

  test("un éxito en medio abierto lo cierra y borra la cuenta de fallos", () => {
    const cb = new CircuitBreaker({ maxFallosConsecutivos: 2 });
    abrir(cb);
    ahora += ESPERA_MS;
    cb.puedeEjecutarAgente(AGENTE);
    cb.registrarExitoAgente(AGENTE);
    assert.deepEqual(cb.estadoAgente(AGENTE), { state: "closed", failureCount: 0 });
    assert.equal(cb.puedeEjecutarAgente(AGENTE), true);
    // y vuelve a necesitar el umbral completo para abrirse otra vez
    cb.registrarFalloAgente(AGENTE);
    assert.equal(cb.estadoAgente(AGENTE).state, "closed");
  });

  test("un fallo en medio abierto lo reabre con una marca de apertura nueva y vuelve a negar", () => {
    const cb = new CircuitBreaker({ maxFallosConsecutivos: 2 });
    abrir(cb);
    ahora += ESPERA_MS;
    cb.puedeEjecutarAgente(AGENTE);
    const reabierto = cb.registrarFalloAgente(AGENTE);
    assert.equal(reabierto.state, "open");
    assert.equal(reabierto.openedAt, ahora, "la espera vuelve a contar desde ahora");
    assert.equal(cb.puedeEjecutarAgente(AGENTE), false);
    ahora += ESPERA_MS - 1;
    assert.equal(cb.puedeEjecutarAgente(AGENTE), false, "la espera nueva no se cumple con el tiempo de la anterior");
  });

  test("un circuito abierto sin marca de apertura no se reabre solo por el paso del tiempo", () => {
    const cb = new CircuitBreaker({ maxFallosConsecutivos: 2 });
    // estado que ninguna ruta normal produce: abierto sin `openedAt`
    cb.agentStates.set(AGENTE, { state: "open", failureCount: 5 });
    ahora += ESPERA_MS * 10;
    assert.equal(cb.puedeEjecutarAgente(AGENTE), false);
  });
});

describe("circuito por agente: independencia entre agentes", () => {
  test("abrir el circuito de un agente no afecta a otro", () => {
    const cb = new CircuitBreaker({ maxFallosConsecutivos: 2 });
    abrir(cb, "coder");
    assert.equal(cb.puedeEjecutarAgente("coder"), false);
    assert.equal(cb.puedeEjecutarAgente("revisor"), true);
  });
});
