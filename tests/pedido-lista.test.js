// @ts-check
/**
 * Spec 2026-12-29-lo-pedido-frente-a-lo-comprobado: la lista, el formato de los pasos y su sitio en el resto de Fragua. Sin
 * navegador, sin modelo y sin red: lo que se hace en un navegador de verdad está en tests/pedido-navegador.test.js.
 */
import "./helpers-sin-residuos.js";
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, realpathSync, rmSync, utimesSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

process.env.FORGE_HOME = realpathSync.native(mkdtempSync(join(tmpdir(), "pedido-casa-")));
delete process.env.FRAGUA_HOME;

const { cmdPedido } = await import("../cli/comandos/pedido.js");
const { cmdVerificar } = await import("../cli/verificar.js");
const { enSusPalabras, listaDelPedido, textoDeLista } = await import("../core/pedido/lista.js");
const { esArchivoDePasos, leerPasos } = await import("../core/pedido/pasos.js");
const { contiene } = await import("../core/pedido/recorrer.js");
const { barrerPerfilesViejos, sePermite, buscarNavegadorInstalado } = await import("../core/pedido/navegador.js");
const { cambiosEntre } = await import("../core/pedido/resultado.js");
const { anotarSinNavegador } = await import("../core/pedido/probar.js");
const { seccionDePasos } = await import("../core/pedido/para-quien-prueba.js");
const { anotarComprobacion, fotografiar } = await import("../core/evidencia/constancias.js");
const { registrarVerificacion } = await import("../core/verificar/registro.js");
const { crearResultado } = await import("../core/verificar/resultado.js");
const { aplicarArchivos } = await import("../core/ciclo/protocolo-archivos.js");

const SPEC = `# Lista

- **CA-001-01** — Al sumar dos precios sale el total. \`dato\`
- **CA-001-02** Puedo borrar una tarea.
- **CA-001-03** Lo que apunto se guarda. [pantalla] (\`.sdd/diseno/pantallas/01-lista.html\`)
- **CA-001-04** La copia se hace cada noche.
`;
const PASOS = [{ abrir: "/" }, { escribir: "pan {unico}", en: "Tarea" }, { pulsar: "Guardar" }, { recargar: true }, { comprobar_texto: "pan {unico}" }];
const guion = (/** @type {any[]} */ pasos, id = "CA-001-03") => JSON.stringify({ criterio: id, pasos });

/** @param {Record<string, string>} [mas] @param {string} [spec] */
function proyecto(mas = {}, spec = SPEC) {
  const d = realpathSync.native(mkdtempSync(join(tmpdir(), "lista con espacio y tílde ")));
  const todo = {
    ".sdd/estado.json": JSON.stringify({ schemaVersion: "1.0", pipeline_step: "code", spec_activa: "s1" }), ".sdd/especificaciones/s1/spec.md": spec,
    ".sdd/estado-tareas.json": JSON.stringify({ tareas: { T001: { cubre_cas: ["CA-001-01", "CA-001-02", "CA-001-03"] } } }),
    "package.json": JSON.stringify({ name: "x", scripts: { test: "node --test" } }), "index.html": "<h1>hola</h1>",
    "tests/suma.test.js": "test('CA-001-01 suma', () => {});\ntest.skip('CA-001-02 borrar', () => {});\n// CA-001-03\ntest('guarda', () => {});", ...mas,
  };
  for (const [r, t] of Object.entries(todo)) { mkdirSync(dirname(join(d, r)), { recursive: true }); writeFileSync(join(d, r), t); }
  return d;
}
/** Deja anotado, como hace la verificación, que las pruebas pasaron sobre lo que hay ahora. @param {string} d */
const pasan = (d) => assert.equal(anotarComprobacion(d, { antes: fotografiar(d), origen: "verificar", nivel: "aislado", veredicto: "pasa", codigoPruebas: 0, comando: "npm test" }), null);
/** @param {string} d */
const estados = (d) => { const l = listaDelPedido(d); assert.ok(l.ok, JSON.stringify(l)); return Object.fromEntries(l.filas.map((f) => [f.criterio.slice(-2), f.estado])); };
/** @param {string[]} args @param {any} [o] */
async function pedido(args, o) {
  /** @type {string[]} */ const out = []; const { log, error } = console;
  console.log = (...a) => { out.push(a.join(" ")); }; console.error = () => {};
  try { return { codigo: await cmdPedido(args, o), out: out.join("\n") }; } finally { console.log = log; console.error = error; }
}

describe("HU-001: la lista", () => {
  test("sin que conste que las pruebas pasaron, nada sale comprobado", () => {
    assert.deepEqual(estados(proyecto()), { "01": "sin_comprobar", "02": "sin_comprobar", "03": "miralo_tu", "04": "sin_comprobar" });
  });
  test("con las pruebas en verde: solo lo que tiene una prueba que se ejecuta y no es de pantalla", () => {
    const d = proyecto();
    pasan(d);
    assert.deepEqual(estados(d), { "01": "comprobado", "02": "sin_comprobar", "03": "miralo_tu", "04": "sin_comprobar" });
    const l = listaDelPedido(d);
    assert.ok(l.ok);
    const t = textoDeLista(l);
    assert.match(t, /1 comprobado, 0 no cumplen, 1 para mirarlo tú, 2 sin comprobar/);
    assert.match(t, /✓ COMPROBADO {2}Al sumar dos precios sale el total\. dato\n {6}La prueba tests\/suma\.test\.js lo nombra y pasó el \d{4}-/);
    assert.match(t, /\? MÍRALO TÚ {2}Lo que apunto se guarda\.\n.*Sus pruebas automáticas pasan, pero no miran la pantalla\./);
    assert.match(t, /· SIN COMPROBAR {2}La copia se hace cada noche\.\n {6}Ninguna prueba lo comprueba\./);
  });
  test("deja de valer si cambian el código o la especificación, o si lo anotado se retoca", () => {
    const d = proyecto();
    pasan(d);
    writeFileSync(join(d, "index.html"), "<h1>otra</h1>");
    assert.equal(estados(d)["01"], "sin_comprobar");
    writeFileSync(join(d, "index.html"), "<h1>hola</h1>");
    assert.equal(estados(d)["01"], "comprobado");
    writeFileSync(join(d, ".sdd/especificaciones/s1/spec.md"), SPEC.replace("dos precios", "tres precios"));
    assert.equal(estados(d)["01"], "sin_comprobar");
    writeFileSync(join(d, ".sdd/especificaciones/s1/spec.md"), SPEC);
    const c = join(d, ".sdd/motor/constancias.json");
    writeFileSync(c, readFileSync(c, "utf8").replace("npm test", "npm  test"));
    assert.equal(estados(d)["01"], "sin_comprobar");
  });
  test("las palabras de la persona, sin marcas ni identificadores", () => {
    assert.equal(enSusPalabras("- [ ] **CA-001-03**: Lo que apunto se guarda. [pantalla] (`.sdd/diseno/pantallas/01-a.html`)", "CA-001-03"), "Lo que apunto se guarda.");
    assert.equal(enSusPalabras("| CA-001-03 | Veo **todo** |", "CA-001-03"), "Veo todo");
    assert.equal(enSusPalabras("- CA-001-03 a\u001b[2Jb\u202e", "CA-001-03"), "a [2Jb");
  });
  test("la orden: códigos, --json, opciones desconocidas y proyecto sin especificación", async () => {
    const d = proyecto();
    const r = await pedido(["--cwd", d]);
    assert.equal(r.codigo, 0);
    assert.match(r.out, /Lo que pediste y lo que se comprobó/);
    const j = JSON.parse((await pedido(["--json", "--cwd", d])).out);
    assert.deepEqual(Object.keys(j), ["ok", "spec", "filas", "resumen", "probadoEl"]);
    assert.deepEqual(Object.keys(j.filas[0]), ["criterio", "texto", "pantalla", "estado", "porque", "con", "capturas", "siguiente"]);
    assert.equal((await pedido(["--otra", "--cwd", d])).codigo, 1);
    const vacio = realpathSync.native(mkdtempSync(join(tmpdir(), "vacio-")));
    const v = await pedido(["--json", "--cwd", vacio]);
    assert.equal(v.codigo, 1);
    assert.equal(JSON.parse(v.out).ok, false);
    assert.equal(existsSync(join(vacio, ".sdd")), false, "leer no deja nada");
  });
  test("verificar --informe-entrega la incluye, también en --json", async () => {
    const d = proyecto();
    pasan(d);
    assert.equal(registrarVerificacion(d, crearResultado(/** @type {any} */ ({ veredicto: "pasa", codigoPruebas: 0, comando: "npm test", lenguaje: "javascript", imagen: "x:1" }))).ok, true);
    const correr = async (/** @type {string[]} */ mas) => { /** @type {string[]} */ const s = []; await cmdVerificar(["--informe-entrega", "--cwd", d, ...mas], { salida: (t) => s.push(t), errores: () => {} }); return s.join("\n"); };
    const t = await correr([]);
    assert.match(t, /## Lo que pediste y lo que se comprobó/);
    assert.match(t, /- \[COMPROBADO\] `Al sumar dos precios sale el total\. dato` \(CA-001-01\)/);
    assert.match(t, /- \[MÍRALO TÚ\] `Lo que apunto se guarda\.` \(CA-001-03\)/);
    const j = JSON.parse(await correr(["--json"]));
    assert.equal(j.pedido.resumen.comprobado, 1);
    assert.equal(j.pedido.criterios.length, 4);
  });
});

describe("HU-002: los pasos", () => {
  const lee = (/** @type {any} */ pasos, criterio = "Lo que apunto se guarda.") => leerPasos(guion(pasos), "CA-001-03", criterio);
  test("solo lo admitido, y ligado a su criterio", () => {
    assert.equal(lee(PASOS).debilidad, null);
    for (const [pasos, por] of /** @type {[any, RegExp][]} */ ([
      [[{ abrir: "/" }, { ejecutar: "alert(1)" }], /no es de los admitidos/], [[{ abrir: "/" }, { pulsar: "a", selector: "#x" }], /«selector»/],
      [[{ abrir: "http://fuera.example/" }], /ruta que empiece/], [[{ abrir: "//fuera.example/" }], /ruta que empiece/], [[{ abrir: "/\\fuera" }], /ruta que empiece/], [[{ abrir: "javascript:alert(1)" }], /ruta que empiece/],
      [[{ pulsar: "x" }], /primer paso/], [[], /entre 1 y/], ["x", /entre 1 y/], [[{ abrir: "/" }, { recargar: 1 }], /recargar/], [[{ abrir: "/" }, { escribir: "x" }], /«en»/],
      [[{ abrir: "/" }, { comprobar_texto: "a\nb" }], /una línea/], [[{ abrir: "/" }, { comprobar_texto: "a".repeat(501) }], /500/], [Array(41).fill({ abrir: "/" }), /entre 1 y 40/], [[{ abrir: "/" }, null], /no es un paso/],
    ])) assert.throws(() => lee(pasos), por, JSON.stringify(pasos).slice(0, 80));
    assert.throws(() => leerPasos(guion(PASOS, "CA-009-09"), "CA-001-03", ""), /tiene que ser CA-001-03/);
    assert.throws(() => leerPasos("{", "CA-001-03", ""), /JSON/);
    assert.throws(() => leerPasos(JSON.stringify({ criterio: "CA-001-03", pasos: PASOS, orden: "rm" }), "CA-001-03", ""), /«orden»/);
  });
  test("lo que no demuestra el criterio se dice y nunca sale comprobado", () => {
    assert.match(String(lee([{ abrir: "/" }, { esperar_texto: "Guardado" }]).debilidad), /no comprueban nada/);
    assert.match(String(lee(PASOS.slice(0, 4)).debilidad), /no comprueban nada/);
    assert.match(String(lee([...PASOS, { pulsar: "Borrar" }]).debilidad), /después del último cambio/);
    const sinRecargar = PASOS.filter((p) => !("recargar" in p));
    assert.match(String(lee(sinRecargar).debilidad), /no recargan/);
    assert.equal(lee(sinRecargar, "Al pulsar, sale en la lista.").debilidad, null);
    const d = proyecto({ "tests/navegador/CA-001-03.json": guion(sinRecargar) });
    assert.equal(estados(d)["03"], "miralo_tu");
    writeFileSync(join(d, "tests/navegador/CA-001-03.json"), "{");
    assert.equal(estados(d)["03"], "miralo_tu");
    writeFileSync(join(d, "tests/navegador/CA-001-03.json"), guion(PASOS));
    pasan(d);
    assert.equal(estados(d)["03"], "sin_comprobar", "unos pasos sin hacer no comprueban nada, aunque las pruebas pasen");
  });
  test("citar un criterio en los pasos no cuenta como prueba automática", () => {
    const d = proyecto({ "tests/navegador/CA-001-04.json": guion([{ abrir: "/" }, { comprobar_texto: "hola" }], "CA-001-04") });
    pasan(d);
    assert.notEqual(estados(d)["04"], "comprobado");
    assert.ok(esArchivoDePasos("tests/navegador/CA-001-04.json"));
    assert.ok(!esArchivoDePasos("tests/navegador/otro.json"));
  });
  test("quien programa no puede escribir los pasos; quien prueba, sí", () => {
    const d = proyecto();
    const archivo = { ruta: "tests/navegador/CA-001-03.json", contenido: guion(PASOS) };
    const coder = aplicarArchivos(d, [archivo], /** @type {any} */ ({ rol: "coder", pruebas: [] }));
    assert.equal(coder.escritos.length, 0, JSON.stringify(coder));
    const qa = aplicarArchivos(d, [archivo], /** @type {any} */ ({ rol: "qa", pruebas: [] }));
    assert.equal(qa.escritos.length, 1, JSON.stringify(qa));
  });
  test("el agente de pruebas recibe el formato solo si su tarea cubre algo de pantalla", () => {
    const d = proyecto();
    assert.equal(seccionDePasos(d, ["CA-001-01"]), "");
    const s = seccionDePasos(d, ["CA-001-01", "CA-001-03"]);
    const ejemplo = /** @type {RegExpExecArray} */ (/^\{"criterio".*$/m.exec(s))[0];
    assert.equal(leerPasos(ejemplo, "CA-001-03", "se guarda").debilidad, null, "el ejemplo que se le da es válido");
  });
  test("sin navegador: se dice, no se bloquea y no se arranca el programa", async () => {
    const d = proyecto({ "tests/navegador/CA-001-03.json": guion(PASOS), "package.json": JSON.stringify({ scripts: { start: "node no-se-ejecuta.js", test: "node --test" } }) });
    const r = await pedido(["--probar", "--cwd", d], { navegador: null, confirmar: () => { throw new Error("no hay nada que confirmar"); } });
    assert.equal(r.codigo, 0, r.out);
    assert.match(r.out, /no se encuentra Chrome, Edge ni Chromium/);
    assert.match(r.out, /\? MÍRALO TÚ {2}Lo que apunto se guarda\.\n {6}No hay un navegador/);
  });
  test("un programa no se arranca si lo pide un agente, si no hay terminal o si el código no coincide", async () => {
    const d = proyecto({ "tests/navegador/CA-001-03.json": guion(PASOS), "s.js": "require('fs').writeFileSync('arrancado', '')", "package.json": JSON.stringify({ scripts: { start: "node s.js", test: "node --test" } }) });
    const navegador = { nombre: "Chrome", ruta: join(d, "no-se-abre") };
    const previo = process.env.FRAGUA_AGENTE;
    process.env.FRAGUA_AGENTE = "un-agente";
    try { assert.equal((await pedido(["--probar", "--cwd", d], { navegador })).codigo, 1); } finally { if (previo === undefined) delete process.env.FRAGUA_AGENTE; else process.env.FRAGUA_AGENTE = previo; }
    const r = await pedido(["--probar", "--cwd", d], { navegador, confirmar: async () => false });
    assert.equal(r.codigo, 1);
    assert.match(r.out, /Se ejecutará: {2}npm start[\s\S]*se queda en los datos de la aplicación[\s\S]*no se ha arrancado nada/);
    assert.equal(existsSync(join(d, "arrancado")), false);
  });
});

describe("HU-003: piezas de seguridad", () => {
  test("qué puede pedir la página", () => {
    const O = "http://127.0.0.1:20001";
    const si = (/** @type {string} */ u, programa = false, principal = false) => sePermite(u, O, { programa, principal });
    assert.ok(si(`${O}/a`) && si(`${O}/a`, false, true) && si("data:text/plain,x") && si(`blob:${O}/x`) && si("about:blank", false, true));
    assert.ok(si("http://localhost:3000/api", true) && !si("http://localhost:3000/api") && !si("http://localhost:3000/", true, true));
    for (const u of ["http://fuera.example/", "http://127.0.0.1.fuera.example/", "http://127.0.0.2/", "http://192.168.1.1/", "http://127.0.0.1@fuera.example/", "file:///C:/x", "chrome://settings", "ftp://127.0.0.1/", "x"]) assert.ok(!si(u, true) && !si(u, true, true), u);
    assert.ok(!si("data:text/html,x", true, true), "la página principal no puede irse a un documento propio");
  });
  test("los textos se buscan por palabras enteras", () => {
    assert.ok(contiene("Tienes  1\ntarea", "1 TAREA") && contiene("(pan)", "pan") && contiene("a pan. b", "pan."));
    assert.ok(!contiene("11 tareas", "1 tarea") && !contiene("Guardados", "guardado") && !contiene("", "x"));
  });
  test("los datos que escribe la aplicación no invalidan la prueba; el código, sí", () => {
    const c = cambiosEntre(new Map([["a.js", "1"], ["datos.json", "1"], ["package.json", "1"]]), new Map([["a.js", "2"], ["datos.json", "2"], ["package.json", "2"], ["b.db", "1"], ["tests/x.json", "1"]]));
    assert.deepEqual(c, { datos: ["b.db", "datos.json"], codigo: ["a.js", "package.json", "tests/x.json"] });
  });
  test("un navegador que está dentro del proyecto no se usa", () => {
    const d = proyecto({ "bin/google-chrome": "#!/bin/sh\n" });
    assert.equal(buscarNavegadorInstalado(d, { plataforma: "linux", env: { PATH: join(d, "bin") } }), null);
    assert.equal(buscarNavegadorInstalado(d, { plataforma: "win32", env: {} }), null);
  });
  test("un perfil que quedó de una muerte a la fuerza se borra la vez siguiente; lo demás no se toca", () => {
    const t = realpathSync.native(mkdtempSync(join(tmpdir(), "perfiles-")));
    for (const n of ["fragua-navegador-abc123", "fragua-navegador-nuevo1", "fragua-navegador-mis-cosas", "otra"]) { mkdirSync(join(t, n)); if (n !== "fragua-navegador-nuevo1") utimesSync(join(t, n), new Date(0), new Date(0)); }
    barrerPerfilesViejos(t);
    assert.deepEqual(readdirSync(t).sort(), ["fragua-navegador-mis-cosas", "fragua-navegador-nuevo1", "otra"]);
  });
  test("lo anotado solo vale para lo que hay ahora", () => {
    const d = proyecto({ "tests/navegador/CA-001-03.json": guion(PASOS) });
    const bloque = "- **CA-001-03** Lo que apunto se guarda. [pantalla] (`.sdd/diseno/pantallas/01-lista.html`)";
    anotarSinNavegador({ cwd: d, spec: "s1", preparados: [{ criterio: "CA-001-03", bloque, pasos: leerPasos(guion(PASOS), "CA-001-03", bloque).pasos }], motivo: "No hay navegador." });
    assert.equal(estados(d)["03"], "miralo_tu");
    writeFileSync(join(d, "index.html"), "otra");
    assert.equal(estados(d)["03"], "sin_comprobar");
    rmSync(join(d, "index.html"));
    assert.equal(estados(d)["03"], "sin_comprobar");
  });
});
