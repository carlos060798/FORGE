// @ts-check
/** Compactación del historial de turnos: funciones puras (spec 2026-12-06-agnosticismo-y-contexto-medible, CA-004). */
import { test } from "node:test";
import assert from "node:assert/strict";
import { RESUMEN_MAX_BYTES, bytesHistorial, debeCompactar, textoAResumir, compactar } from "../core/ciclo/compactar.js";
import { comprobarConversacion } from "../core/llm-providers/stub-provider.js";

let ids = 0;
function conversacion(turnos, relleno = "x") {
  const m = [{ rol: "usuario", contenido: "## Tarea\nhaz algo" }];
  for (let i = 0; i < turnos; i++) {
    const id = `u${++ids}`;
    m.push({ rol: "asistente", contenido: [{ tipo: "texto", texto: "Sigo." }, { tipo: "uso_herramienta", id, nombre: "leer_archivo", entrada: { ruta: "a.js" } }] });
    m.push({ rol: "usuario", contenido: [{ tipo: "resultado_herramienta", idUso: id, contenido: relleno.repeat(100), esError: false }] });
  }
  return m;
}

test("bytesHistorial suma bytes UTF-8 de toda la conversación", () => {
  const m = conversacion(2);
  assert.ok(bytesHistorial(m) > 200);
  assert.ok(bytesHistorial(conversacion(2, "ñ")) > bytesHistorial(m));
});

test("debeCompactar exige superar el umbral y tener turnos de sobra", () => {
  const m = conversacion(6);
  assert.equal(debeCompactar(m, 10, 4), true);
  assert.equal(debeCompactar(m, 10_000_000, 4), false);
  assert.equal(debeCompactar(conversacion(4), 10, 4), false);
});

test("compactar conserva los últimos turnos, alterna roles y no deja resultados huérfanos", () => {
  const m = conversacion(6);
  const c = compactar(m, 2, "resumen: se leyó a.js");
  assert.equal(c.length, 1 + 4);
  assert.equal(c[0].rol, "usuario");
  assert.match(c[0].contenido, /## Tarea/);
  assert.match(c[0].contenido, /resumen: se leyó a.js/);
  assert.match(c[0].contenido, /<<<.*inicio/);   // dato no confiable
  assert.deepEqual(c.slice(1), m.slice(-4));
  comprobarConversacion(c);
  assert.ok(bytesHistorial(c) < bytesHistorial(m));
});

test("compactar es determinista (reanudar da la misma conversación byte a byte)", () => {
  const m = conversacion(6);
  assert.equal(JSON.stringify(compactar(m, 2, "r")), JSON.stringify(compactar(structuredClone(m), 2, "r")));
});

test("textoAResumir incluye solo los turnos que se van a sustituir", () => {
  const m = conversacion(3, "z");
  m[1].contenido[0].texto = "PRIMERO";
  m[5].contenido[0].texto = "ULTIMO";
  const t = textoAResumir(m, 1);
  assert.match(t, /PRIMERO/);
  assert.doesNotMatch(t, /ULTIMO/);
});

// C2-05 (spec 2026-12-06, CA-004-04): los resúmenes sucesivos no se acumulan en el primer mensaje
test("con la base del primer mensaje, el resumen nuevo SUSTITUYE al anterior y el primero tiene techo", () => {
  const base = "## Tarea\nhaz algo";
  let m = conversacion(6);
  let tamanos = [];
  for (let i = 1; i <= 8; i++) {
    m = compactar(m, 1, `RESUMEN-${i} ` + "r".repeat(20_000), { base });
    tamanos.push(Buffer.byteLength(m[0].contenido, "utf8"));
    assert.equal((m[0].contenido.match(/## Resumen de tus turnos anteriores/g) ?? []).length, 1, `compactación ${i}`);
    assert.ok(m[0].contenido.includes(`RESUMEN-${i} `));
    if (i > 1) assert.ok(!m[0].contenido.includes(`RESUMEN-${i - 1} `), "el resumen anterior ya no está");
    // vuelve a haber turnos que resumir
    m = [m[0], ...conversacion(4).slice(1)];
  }
  const techo = Buffer.byteLength(base, "utf8") + RESUMEN_MAX_BYTES + 1024;
  for (const t of tamanos) assert.ok(t <= techo, `${t} <= ${techo}`);
  assert.equal(tamanos.at(-1), tamanos.at(-2), "con resúmenes del mismo tamaño el primer mensaje no crece");
});

test("textoAResumir con resumen previo lo incluye para que el nuevo lo integre", () => {
  const m = conversacion(3, "z");
  assert.doesNotMatch(textoAResumir(m, 1), /Resumen anterior/);
  const t = textoAResumir(m, 1, "SE LEYÓ a.js");
  assert.match(t, /Resumen anterior/);
  assert.match(t, /SE LEYÓ a\.js/);
  assert.ok(t.indexOf("SE LEYÓ a.js") < t.indexOf("### asistente"));
});
