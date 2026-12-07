// @ts-check
/** Consulta de la memoria del proyecto para el prompt (spec 2026-12-06, CA-005). */
import "./helpers-sin-residuos.js";
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, symlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { INDICE_MAX_BYTES, INDICE_MAX_ENTRADAS, cargarIndice, entradasQueTocan, formatearMemoria, podarEntradas, podarIndice } from "../guardian/shared/memoria-consulta.js";

const AHORA = Date.parse("2026-12-05T00:00:00Z");
const dia = 86_400_000;
function proyecto(entradas, extra = "") {
  const cwd = mkdtempSync(join(tmpdir(), "forge-memcons-"));
  mkdirSync(join(cwd, ".sdd", "memoria"), { recursive: true });
  writeFileSync(join(cwd, ".sdd", "memoria", "indice.jsonl"), entradas.map((e) => JSON.stringify(e)).join("\n") + "\n" + extra);
  return cwd;
}
const e = (archivo, haceDias, otros = {}) => ({ ts: AHORA - haceDias * dia, fecha: "f", agente: "tester", archivo, resumen: `cambio en ${archivo} hace ${haceDias}`, bytes: 10, ...otros });

test("cargarIndice tolera un índice ausente y líneas rotas", () => {
  assert.deepEqual(cargarIndice(mkdtempSync(join(tmpdir(), "forge-memcons-"))), []);
  assert.equal(cargarIndice(proyecto([e("a.js", 1)], "{rota\n")).length, 1);
});

test("filtra por rutas, ordena por recencia y respeta el límite", () => {
  const cwd = proyecto([e("src/a.js", 5), e("src/b.js", 1), e("src\\a.js", 2), e("src/a.js", 3)]);
  const r = entradasQueTocan(cwd, { rutas: ["./src/a.js"], limite: 2, ahora: AHORA });
  assert.deepEqual(r.map((x) => x.resumen), ["cambio en src\\a.js hace 2", "cambio en src/a.js hace 3"]);
});

test("excluye las vencidas y las de más de 90 días", () => {
  const cwd = proyecto([e("a.js", 1, { vigente_hasta: "2026-12-01" }), e("a.js", 100), e("a.js", 2, { vigente_hasta: "2027-01-01", origen: "ciclo" })]);
  const r = entradasQueTocan(cwd, { rutas: ["a.js"], ahora: AHORA });
  assert.equal(r.length, 1);
  assert.equal(r[0].origen, "ciclo");
});

// Revisión de seguridad 2026-12-05: una fecha futura no caducaba nunca y quedaba la primera
test("descarta las entradas con fecha futura, salvo un margen pequeño de reloj", () => {
  const cwd = proyecto([e("a.js", -3650, { resumen: "futura" }), e("a.js", -1, { resumen: "mañana" }), e("a.js", -1 / 1440, { resumen: "un minuto" }), e("a.js", 1, { resumen: "ayer" })]);
  const r = entradasQueTocan(cwd, { rutas: ["a.js"], ahora: AHORA });
  assert.deepEqual(r.map((x) => x.resumen), ["un minuto", "ayer"]);
});

test("filtra por agente si se pide", () => {
  const cwd = proyecto([e("a.js", 1), e("a.js", 2, { agente: "otro" })]);
  assert.equal(entradasQueTocan(cwd, { rutas: ["a.js"], agente: "otro", ahora: AHORA }).length, 1);
});

test("formatearMemoria no pasa del tope de bytes y dice la procedencia", () => {
  const cwd = proyecto(Array.from({ length: 50 }, (_, i) => e("a.js", i % 80, { resumen: "z".repeat(200) })));
  const r = entradasQueTocan(cwd, { rutas: ["a.js"], limite: 50, ahora: AHORA });
  const t = formatearMemoria(r, 1000);
  assert.ok(Buffer.byteLength(t, "utf8") <= 1000);
  assert.match(t, /origen: hook/);
  assert.equal(formatearMemoria([], 1000), "");
});

// ── C2-05 (spec 2026-12-06, CA-005-04): el índice tiene techo ────────────────────────────────────────────────

const claves = (r) => r.map((x) => `${x.archivo}|${x.resumen}`);
const bytesDe = (r) => r.reduce((t, x) => t + Buffer.byteLength(JSON.stringify(x), "utf8") + 1, 0);

test("podarEntradas: caduca lo vencido y lo de más de 90 días, pero deja la más reciente de cada archivo", () => {
  const entradas = [
    e("a.js", 200, { resumen: "a-vieja" }), e("a.js", 100, { resumen: "a-ultima" }),        // a.js: solo se conserva la última
    e("b.js", 100, { resumen: "b-vieja-pero-unica" }),                                      // única de b.js: se conserva
    e("c.js", 3, { resumen: "c-vencida", vigente_hasta: "2026-12-01" }), e("c.js", 2, { resumen: "c-vigente" }),
    e("g.js", 1, { resumen: "g-ultima-vencida", vigente_hasta: "2026-12-01" }),             // la última de g.js se queda aunque venció
    e("d.js", 3, { resumen: "d-reciente" }),
  ];
  const r = podarEntradas(entradas, { ahora: AHORA });
  assert.deepEqual(claves(r.entradas), ["a.js|a-ultima", "b.js|b-vieja-pero-unica", "c.js|c-vigente", "g.js|g-ultima-vencida", "d.js|d-reciente"]);
  assert.equal(r.caducadas, 2);
});

test("podarEntradas: una fecha futura no vale como la más reciente ni se conserva", () => {
  const r = podarEntradas([e("a.js", 5, { resumen: "real" }), e("a.js", -3650, { resumen: "futura" })], { ahora: AHORA });
  assert.deepEqual(claves(r.entradas), ["a.js|real"]);
  assert.equal(r.futuras, 1);
});

test("podarEntradas: con tope de entradas quita las más antiguas y deja la más reciente de cada archivo", () => {
  const entradas = [];
  for (let i = 0; i < 30; i++) entradas.push(e(`f${i % 5}.js`, 60 - i, { resumen: `n${i}` }));   // 5 archivos, 30 entradas, ninguna caducada
  const r = podarEntradas(entradas, { ahora: AHORA, maxEntradas: 8 });
  assert.equal(r.entradas.length, 8);
  for (let f = 0; f < 5; f++) {
    const ultima = entradas.filter((x) => x.archivo === `f${f}.js`).sort((x, y) => y.ts - x.ts)[0];
    assert.ok(r.entradas.includes(ultima), `la última de f${f}.js sigue`);
  }
  // se conserva el orden del archivo
  assert.deepEqual(r.entradas.map((x) => x.ts), [...r.entradas.map((x) => x.ts)].sort((x, y) => x - y));
  assert.equal(r.porTope, 22);
});

test("podarEntradas: con tope de bytes también", () => {
  const entradas = Array.from({ length: 40 }, (_, i) => e(`f${i % 4}.js`, 40 - i, { resumen: "z".repeat(300) + i }));
  const r = podarEntradas(entradas, { ahora: AHORA, maxBytes: 3000 });
  assert.ok(bytesDe(r.entradas) <= 3000, `${bytesDe(r.entradas)}`);
  for (let f = 0; f < 4; f++) assert.ok(r.entradas.some((x) => x.archivo === `f${f}.js`));
});

test("podarEntradas: el tope manda aunque haya más archivos que topes (cae la última de los más antiguos)", () => {
  const entradas = Array.from({ length: 10 }, (_, i) => e(`f${i}.js`, 10 - i));
  const r = podarEntradas(entradas, { ahora: AHORA, maxEntradas: 4 });
  assert.deepEqual(r.entradas.map((x) => x.archivo), ["f6.js", "f7.js", "f8.js", "f9.js"]);
});

test("podarEntradas: los topes por defecto son los exportados y no cambian lo que cabe", () => {
  assert.ok(INDICE_MAX_ENTRADAS > 0 && INDICE_MAX_BYTES > 0);
  const entradas = [e("a.js", 1), e("b.js", 2)];
  const r = podarEntradas(entradas, { ahora: AHORA });
  assert.deepEqual(r.entradas, entradas);
  assert.equal(r.caducadas + r.futuras + r.porTope, 0);
});

test("podarIndice: reescribe el archivo con el tope, sin dejar temporales, y una segunda vez no cambia nada", () => {
  const entradas = Array.from({ length: 300 }, (_, i) => e(`f${i % 10}.js`, 30 + (i % 50) / 10, { resumen: `n${i}`, ts: AHORA - i * 1000 }));
  const cwd = proyecto(entradas, "{rota\n");
  const r = podarIndice(cwd, { ahora: AHORA, maxEntradas: 50 });
  assert.equal(r.podada, true);
  const tras = cargarIndice(cwd);
  assert.equal(tras.length, 50);
  assert.equal(r.despues.entradas, 50);
  assert.equal(readFileSync(join(cwd, ".sdd", "memoria", "indice.jsonl"), "utf8").includes("rota"), false, "la línea ilegible se va");
  assert.deepEqual(readdirSync(join(cwd, ".sdd", "memoria")), ["indice.jsonl"]);
  const bytes = readFileSync(join(cwd, ".sdd", "memoria", "indice.jsonl"));
  assert.equal(podarIndice(cwd, { ahora: AHORA, maxEntradas: 50 }).podada, false);
  assert.deepEqual(readFileSync(join(cwd, ".sdd", "memoria", "indice.jsonl")), bytes);
});

test("podarIndice: sin índice no hace nada y no lo crea", () => {
  const cwd = mkdtempSync(join(tmpdir(), "forge-memcons-"));
  assert.equal(podarIndice(cwd, { ahora: AHORA }).podada, false);
  assert.equal(existsSync(join(cwd, ".sdd")), false);
});

test("podarIndice: un enlace no se sigue ni se reescribe", { skip: process.platform === "win32" && "los enlaces simbólicos piden permisos en Windows" }, () => {
  const cwd = mkdtempSync(join(tmpdir(), "forge-memcons-"));
  const fuera = join(mkdtempSync(join(tmpdir(), "forge-memcons-fuera-")), "ajeno.jsonl");
  const original = Array.from({ length: 20 }, (_, i) => JSON.stringify(e("a.js", 100 + i))).join("\n") + "\n";
  writeFileSync(fuera, original);
  mkdirSync(join(cwd, ".sdd", "memoria"), { recursive: true });
  symlinkSync(fuera, join(cwd, ".sdd", "memoria", "indice.jsonl"));
  assert.equal(podarIndice(cwd, { ahora: AHORA, maxEntradas: 3 }).podada, false);
  assert.equal(readFileSync(fuera, "utf8"), original);
});
