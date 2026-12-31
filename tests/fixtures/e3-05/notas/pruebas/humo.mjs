// Prueba de humo: arranca el servidor y maneja la pantalla de verdad contra él, sin navegador ni dependencias.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { crearServidor } from "../servidor.js";

const servidor = crearServidor();
await new Promise((listo) => servidor.listen(0, "127.0.0.1", listo));
const base = `http://127.0.0.1:${servidor.address().port}`;
try {
  const html = await (await fetch(base + "/")).text();
  // Solo existen los elementos que el HTML declara: un id cambiado rompe la pantalla, como en un navegador
  const elementos = new Map([...html.matchAll(/\sid="([^"]+)"/g)].map(([, id]) => [id, {
    value: "", textContent: "", manejadores: {},
    addEventListener(tipo, fn) { this.manejadores[tipo] = fn; },
  }]));
  const script = await (await fetch(base + "/app.js")).text();
  vm.runInNewContext(script, {
    document: { getElementById: (id) => elementos.get(id) ?? null },
    fetch: (ruta, o) => fetch(base + ruta, o),
    encodeURIComponent,
  });
  const el = (id) => { const e = elementos.get(id); assert.ok(e, `falta #${id}`); return e; };
  const pulsar = async (id, valores) => {
    for (const [campo, valor] of Object.entries(valores)) el(campo).value = valor;
    await el(id).manejadores.click();
    return el("aviso").textContent;
  };
  assert.equal(el("aviso").textContent, "Lista");
  assert.equal(await pulsar("boletin", { documento: "10" }), "Definitiva: 3.3");
  assert.equal(await pulsar("guardar", { materia: "mat", nota: "3.6" }), "Guardada");
  assert.equal(await pulsar("boletin", {}), "Definitiva: 3.4");
  assert.equal(await pulsar("reprobando", { grado: "5" }), "Reprobando: Ana");
} finally {
  servidor.close();
  servidor.closeAllConnections(); // sin esto las conexiones abiertas retrasan la salida
}
console.log("humo: ok");
