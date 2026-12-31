// @ts-check
/**
 * Ejemplos que una persona acuerda antes del cambio (spec 2026-12-29-ejemplos-acordados).
 * Docker falso: «el contenedor» es node sobre la copia. El aislamiento real se mira en ejemplos-docker.test.js.
 */
import "./helpers-sin-residuos.js";
import { test, describe, after } from "node:test";
import assert from "node:assert/strict";
import { existsSync, mkdtempSync, mkdirSync, readFileSync, readdirSync, writeFileSync, rmSync, realpathSync } from "node:fs";
import { spawn, execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { validar } from "../core/contrato/validar.js";
import { anadirEjemplo, valorDe } from "../core/ejemplos/anadir.js";
import { leerConductor, prepararConductor } from "../core/ejemplos/conductor.js";
import { iguales, leerEjemplos, leerTexto } from "../core/ejemplos/formato.js";
import { firmarEjemplos, leerFirmas } from "../core/ejemplos/firma.js";
import { estadoDeEjemplos, resumenDeEjemplos } from "../core/ejemplos/estado.js";
import { informeDeEntrega } from "../core/evidencia/entrega.js";
import { MAX_LINEAS } from "../core/verificar/pantalla.js";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const FIXTURE = join(RAIZ, "tests", "fixtures", "verificar-docker-falso.mjs");
const ESQUEMA = JSON.parse(readFileSync(join(RAIZ, "docs", "contrato", "resultado-verificar.schema.json"), "utf8"));
const base = realpathSync(mkdtempSync(join(tmpdir(), "forge-ejemplos-t-")));
after(() => rmSync(base, { recursive: true, force: true }));
let n = 0;
const git = (/** @type {string} */ d, /** @type {string[]} */ ...a) => execFileSync("git", ["-c", "user.email=t@t", "-c", "user.name=t", "-c", "commit.gpgsign=false", "-c", "core.autocrlf=false", ...a], { cwd: d, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim();
/** @param {string} dir @param {Record<string, string|null>} a */
const escribir = (dir, a) => { for (const [k, v] of Object.entries(a)) { if (v === null) { rmSync(join(dir, k)); continue; } mkdirSync(dirname(join(dir, k)), { recursive: true }); writeFileSync(join(dir, k), v); } };
const guardar = (/** @type {string} */ dir, m = "x") => { git(dir, "add", "-A"); git(dir, "commit", "-q", "-m", m); };

const ANTES = "export const precio = (n) => n;\n";
const con = (/** @type {string} */ cuerpo) => `${ANTES}export function descuento(n) {\n  ${cuerpo}\n}\n`;
const MAL = con("return n * 0.99;");
const BIEN = con("return n * 0.9;");
const prueba = (/** @type {number} */ v) => `import { test } from "node:test";\nimport assert from "node:assert";\nimport { descuento } from "../src/descuento.js";\ntest("aplica el descuento", () => { assert.equal(descuento(100), ${v}); assert.equal(descuento(0), 0); });\n`;
const DIEZ = { que: "El descuento es del 10 %", archivo: "src/descuento.js", funcion: "descuento", entrada: [100], salida: 90 };

/** Un proyecto con un commit, sin el cambio. @param {Record<string, string>} [mas] */
function proyecto(mas = {}) {
  const dir = join(base, `p${++n}`, "proyecto con ñ");
  mkdirSync(dir, { recursive: true });
  git(dir, "init", "-q", "-b", "main");
  escribir(dir, { "package.json": JSON.stringify({ name: "d", type: "module", scripts: { test: "node --test" } }), "src/descuento.js": ANTES, ...mas });
  guardar(dir);
  return dir;
}
const casa = (/** @type {string} */ dir) => join(dirname(dir), "home");
const envDe = (/** @type {string} */ dir) => ({ FRAGUA_HOME: casa(dir), FORGE_HOME: casa(dir) });
const tty = { isTTY: true };
/** Una persona de mentira, solo en proyectos de ensayo. @param {string} dir @param {Record<string, any>} [mas] */
const persona = (dir, mas = {}) => ({ stdin: tty, stdout: tty, stderr: tty, env: envDe(dir), codigo: "ABC234", leerLinea: async () => "abc234", ...mas });
/** @param {string} dir @param {Record<string, any>} [mas] */
async function firmar(dir, mas) {
  /** @type {string[]} */ const dicho = [];
  const r = await firmarEjemplos(dir, { escribir: (t) => dicho.push(t), persona: persona(dir, mas) });
  return { ...r, dicho: dicho.join("\n") };
}
/** El cambio: el código y su prueba, del mismo autor. @param {string} dir */
const cambiar = (dir, codigo = MAL, espera = 99) => escribir(dir, { "src/descuento.js": codigo, "tests/descuento.test.js": prueba(espera) });

/** @param {string} dir @param {string[]} [args] @param {Record<string, string>} [extra] @returns {Promise<{ codigo: number|null, salida: string, errores: string }>} */
function comprobar(dir, args = [], extra = {}) {
  const temporal = join(dirname(dir), "tmp"); mkdirSync(temporal, { recursive: true });
  const { NODE_TEST_CONTEXT: _o, CI: _c, ...heredado } = process.env;
  return new Promise((listo, mal) => {
    const p = spawn(process.execPath, [FIXTURE, "--cwd", dir, ...args], { env: { ...heredado, TEMP: temporal, TMP: temporal, TMPDIR: temporal, ...envDe(dir), FALSO_ORDEN: "comprobar", ...extra } });
    let salida = ""; let errores = "";
    p.stdout.on("data", (d) => { salida += d; }); p.stderr.on("data", (d) => { errores += d; });
    p.on("error", mal);
    p.on("close", (codigo) => listo({ codigo, salida, errores }));
  });
}
const enJson = async (/** @type {string} */ dir, /** @type {string[]} */ args = [], extra = {}) => { const r = await comprobar(dir, ["--json", ...args], extra); return { ...r, j: JSON.parse(r.salida) }; };

describe("el caso del 1 % en vez del 10 %", () => {
  test("sin ejemplos sale demostrado y dice «probado por el autor»", async () => {
    const dir = proyecto(); cambiar(dir);
    const r = await enJson(dir);
    assert.equal(r.codigo, 0, r.salida);
    assert.equal(r.j.ejemplos.procedencia, "autor");
    assert.match(r.j.ejemplos.detalle, /^Probado por el autor: nadie acordó/);
    assert.ok(r.j.noComprobado.some((/** @type {string} */ x) => /ningún ejemplo acordado/.test(x)));
    assert.equal(existsSync(casa(dir)), false, "sin ejemplos firmados no se escribe nada en los datos del usuario");
  });

  test("con el ejemplo firmado antes, se rechaza aunque su prueba pase; y con el 10 % sale «probado con un ejemplo previo»", async () => {
    const dir = proyecto();
    anadirEjemplo(dir, DIEZ);
    assert.equal((await firmar(dir)).ok, true);
    cambiar(dir);
    const mal = await comprobar(dir);
    assert.equal(mal.codigo, 1, mal.salida);
    assert.match(mal.salida, /NO CUMPLE LO ACORDADO/);
    assert.match(mal.salida, /descuento\(100\) tiene que dar 90 y dio 99 \(El descuento es del 10 %\)/);
    assert.doesNotMatch(mal.salida, /DEMOSTRADO/);
    const jm = (await enJson(dir)).j;
    assert.deepEqual([jm.veredicto, jm.motivoCodigo, jm.codigoPruebas, jm.rojoVerde.comprobado, jm.ejemplos.cumplen], ["falla", "ejemplo_incumplido", 0, false, 0]);
    assert.deepEqual(validar(ESQUEMA, jm), []);

    cambiar(dir, BIEN, 90);
    const si = await comprobar(dir, ["--registrar"]);
    assert.equal(si.codigo, 0, si.salida);
    assert.match(si.salida, /DEMOSTRADO/);
    assert.match(si.salida, /Probado con un ejemplo previo: una persona lo firmó/);
    assert.ok(si.salida.trim().split("\n").length <= MAX_LINEAS, si.salida);
    // Registro, evento, informe de entrega y lista de lo pedido
    const guardado = JSON.parse(readFileSync(join(dir, ".sdd/verificaciones", readdirSync(join(dir, ".sdd/verificaciones"))[0]), "utf8"));
    assert.equal(guardado.ejemplos.procedencia, "ejemplo_previo");
    assert.deepEqual(validar(ESQUEMA, guardado), []);
    assert.match(readFileSync(join(dir, ".sdd/events.jsonl"), "utf8"), /"ejemplos":\{"procedencia":"ejemplo_previo"/);
    const entrega = informeDeEntrega(dir, { env: envDe(dir) });
    assert.ok(entrega.ok); assert.match(entrega.texto, /Probado con un ejemplo previo/);
    const s = estadoDeEjemplos(dir, envDe(dir));
    assert.equal(s.comprobacion?.vigente, true);
    assert.match(resumenDeEjemplos(s).join("\n"), /todos firmados por una persona\. Probado con un ejemplo previo/);
    escribir(dir, { "src/otro.js": "export const x = 1;\n" });
    assert.match(resumenDeEjemplos(estadoDeEjemplos(dir, envDe(dir))).join("\n"), /Algo cambió/);
    const g = (await enJson(dir)).j.garantias.find((/** @type {any} */ x) => x.id === "ejemplo_previo");
    assert.equal(g.cumple, true);
  });

  test("también en verificar, y aceptar avisos graves no salva un ejemplo que no se cumple", async () => {
    const dir = proyecto({ "tests/vieja.test.js": 'import { test } from "node:test"; import assert from "node:assert"; import { precio } from "../src/descuento.js"; test("precio", () => assert.equal(precio(1), 1));\n' });
    anadirEjemplo(dir, DIEZ); await firmar(dir); cambiar(dir); rmSync(join(dir, "tests/vieja.test.js"));
    const v = await enJson(dir, ["--rojo-desde", "HEAD", "--aceptar-avisos", "Prueba retirada"], { FALSO_ORDEN: "verificar", FALSO_PERSONA: "1" });
    assert.deepEqual([v.codigo, v.j.motivoCodigo, "aceptacion" in v.j], [1, "ejemplo_incumplido", false], v.salida);
  });
});

describe("«antes» y «persona» se demuestran", () => {
  test("sin firmar se ejecuta, pero no cuenta como previo; y si no se cumple, se rechaza", async () => {
    const dir = proyecto(); anadirEjemplo(dir, DIEZ); cambiar(dir, BIEN, 90);
    const r = await enJson(dir);
    assert.deepEqual([r.codigo, r.j.ejemplos.procedencia, r.j.ejemplos.firma, r.j.ejemplos.resultados[0].condicion], [0, "autor", "sin_firma", "sin_firma"], r.salida);
    cambiar(dir);
    assert.equal((await enJson(dir)).j.motivoCodigo, "ejemplo_incumplido");
  });

  test("firmado con el cambio ya empezado: posterior", async () => {
    const dir = proyecto(); cambiar(dir, BIEN, 90); anadirEjemplo(dir, DIEZ);
    const f = await firmar(dir);
    assert.ok(f.ok); assert.match(f.dicho, /cambios sin guardar en git.*src\/descuento\.js/s);
    const r = await enJson(dir);
    assert.deepEqual([r.j.ejemplos.procedencia, r.j.ejemplos.resultados[0].condicion], ["autor", "posterior"]);
    assert.match(r.j.ejemplos.detalle, /ya empezado \(src\/descuento\.js\)/);
    // Retocar el código después no lo vuelve previo
    cambiar(dir, `${BIEN}// nada\n`, 90);
    assert.equal((await enJson(dir)).j.ejemplos.resultados[0].condicion, "posterior");
  });

  test("editar o borrar uno firmado impide el éxito; añadir otro no toca los firmados", async () => {
    const dir = proyecto(); const en = anadirEjemplo(dir, DIEZ); await firmar(dir); cambiar(dir);
    const archivo = join(dir, en); const original = readFileSync(archivo, "utf8");
    writeFileSync(archivo, original.replace("90", "99"));
    const e = await enJson(dir);
    assert.deepEqual([e.codigo, e.j.motivoCodigo], [1, "ejemplos_cambiados"], e.salida);
    assert.match(e.j.motivo, /descuento\(100\) → 90/);
    rmSync(archivo);
    assert.equal((await enJson(dir)).j.motivoCodigo, "ejemplos_cambiados");
    writeFileSync(archivo, original);
    cambiar(dir, BIEN, 90);
    anadirEjemplo(dir, { ...DIEZ, entrada: [50], salida: 45 });
    const r = await enJson(dir);
    assert.deepEqual([r.codigo, r.j.ejemplos.procedencia, ...r.j.ejemplos.resultados.map((/** @type {any} */ x) => x.condicion)], [0, "ejemplo_previo", "previo", "sin_firma"], r.salida);
    // Volver a firmar con el cambio hecho no hace posterior el que ya era previo
    assert.ok((await firmar(dir)).ok);
    const s = (await enJson(dir)).j.ejemplos;
    assert.deepEqual([s.procedencia, ...s.resultados.map((/** @type {any} */ x) => x.condicion)], ["ejemplo_previo", "previo", "posterior"]);
  });

  test("vale para cambios posteriores al commit en el que se firmó", async () => {
    const dir = proyecto(); anadirEjemplo(dir, DIEZ); await firmar(dir); guardar(dir, "acordado");
    escribir(dir, { "src/descuento.js": con("return n;") }); guardar(dir, "a medias");
    cambiar(dir, BIEN, 90);
    assert.equal((await enJson(dir)).j.ejemplos.resultados[0].condicion, "previo");
  });

  test("si ya se cumplía sin el cambio, no dice que lo demuestre", async () => {
    const dir = proyecto({ "src/descuento.js": BIEN });
    anadirEjemplo(dir, DIEZ); await firmar(dir);
    escribir(dir, { "src/descuento.js": BIEN.replace("n * 0.9;", "n > 1000 ? 0 : n * 0.9;"), "tests/descuento.test.js": prueba(90).replace("assert.equal(descuento(0), 0);", "assert.equal(descuento(2000), 0); assert.equal(descuento(1000), 900);") });
    const r = await enJson(dir);
    assert.deepEqual([r.codigo, r.j.ejemplos.procedencia, r.j.ejemplos.resultados[0].antes], [0, "autor", "cumplia"], r.salida);
    assert.match(r.j.ejemplos.detalle, /ya se cumplían sin el cambio/);
  });

  test("un agente, la integración continua, un código mal tecleado y una orden sin terminal no firman", async () => {
    const dir = proyecto(); anadirEjemplo(dir, DIEZ);
    for (const [mas, dice] of /** @type {[Record<string, any>, RegExp][]} */ ([
      [{ env: { ...envDe(dir), FRAGUA_AGENTE: "robot" } }, /lo ejecuta un agente \(robot\)/],
      [{ env: { ...envDe(dir), CI: "true" } }, /la integración continua/],
      [{ stdin: { isTTY: false } }, /exige un terminal/],
      [{ leerLinea: async () => "NADA" }, /el código no coincide/],
    ])) {
      const r = await firmar(dir, mas);
      assert.equal(r.ok, false); assert.match(r.texto, dice);
      assert.equal(leerFirmas(dir, envDe(dir)).firmas.length, 0);
    }
    const entre = await firmar(dir, { leerLinea: async () => { anadirEjemplo(dir, { ...DIEZ, entrada: [1], salida: 1 }); return "ABC234"; } });
    assert.equal(entre.ok, false); assert.match(entre.texto, /cambiaron mientras/);
  });

  test("una firma fabricada en los datos del usuario no vale", async () => {
    const dir = proyecto(); const en = anadirEjemplo(dir, DIEZ); await firmar(dir);
    const buscar = (/** @type {string} */ d) => /** @type {string} */ (readdirSync(d, { recursive: true }).map(String).find((x) => x.endsWith("ejemplos-firma.json")));
    const ruta = join(casa(dir), buscar(casa(dir)));
    writeFileSync(ruta, readFileSync(ruta, "utf8").replace(/"quien":"[^"]*"/, '"quien":"otra"'));
    const f = leerFirmas(dir, envDe(dir));
    assert.equal(f.firmas.length, 0); assert.match(String(f.motivo), /dañada/);
    assert.ok(en);
  });
});

describe("en integración continua", () => {
  const CI = { CI: "true" };
  test("el que ya estaba en la referencia cuenta, y se dice que la firma no se puede comprobar", async () => {
    const dir = proyecto(); anadirEjemplo(dir, DIEZ); guardar(dir, "acordado"); cambiar(dir, BIEN, 90);
    const r = await enJson(dir, [], CI);
    assert.deepEqual([r.codigo, r.j.ejemplos.procedencia, r.j.ejemplos.firma, r.j.ejemplos.resultados[0].condicion], [0, "ejemplo_en_la_base", "no_comprobable", "en_la_base"], r.salida);
    assert.match(r.j.ejemplos.detalle, /sin firma comprobable.*no se puede saber si lo acordó una persona/);
    assert.equal(r.j.garantias.find((/** @type {any} */ x) => x.id === "ejemplo_previo").cumple, false);
    assert.deepEqual(validar(ESQUEMA, r.j), []);
    cambiar(dir);
    assert.equal((await enJson(dir, [], CI)).j.motivoCodigo, "ejemplo_incumplido");
  });

  test("uno que llega con el cambio no es previo, y editar o borrar los que estaban es un aviso grave", async () => {
    const dir = proyecto(); cambiar(dir, BIEN, 90); anadirEjemplo(dir, DIEZ);
    const nuevo = await enJson(dir, [], CI);
    assert.deepEqual([nuevo.codigo, nuevo.j.ejemplos.procedencia], [0, "autor"], nuevo.salida);
    const otro = proyecto(); const en = anadirEjemplo(otro, DIEZ); guardar(otro, "acordado"); cambiar(otro);
    writeFileSync(join(otro, en), readFileSync(join(otro, en), "utf8").replace("90", "99"));
    const e = await enJson(otro, [], CI);
    assert.deepEqual([e.codigo, e.j.motivoCodigo, e.j.avisosGraves.map((/** @type {any} */ g) => g.codigo)], [1, "avisos_graves", ["ejemplos_cambiados"]], e.salida);
    rmSync(join(otro, en));
    assert.equal((await enJson(otro, [], CI)).j.motivoCodigo, "avisos_graves");
    // Si la persona los cambió y los firmó, en su equipo no es un aviso
    anadirEjemplo(otro, DIEZ); await firmar(otro);
    writeFileSync(join(otro, en), readFileSync(join(otro, en), "utf8").replace("90", "99")); await firmar(otro);
    const f = await enJson(otro);
    assert.equal(f.j.avisosGraves, undefined, f.salida); assert.equal(f.codigo, 0);
  });
});

describe("lo que nunca es un éxito", () => {
  /** @type {[string, string, string, RegExp?][]} */
  const ataques = [
    ["cierra el proceso", "if (!process.env.NODE_TEST_CONTEXT) process.exit(0); return n * 0.99;", "ejemplo_sin_resultado", /se cerró antes/],
    ["imprime algo que parece el resultado y sale", 'if (!process.env.NODE_TEST_CONTEXT) { console.log("cumple 90\\nfragua fin 1\\n0 {\\"tipo\\":\\"valor\\",\\"valor\\":90}"); process.exit(0); } return n * 0.99;', "ejemplo_sin_resultado"],
    ["escribe por el canal del conductor un resultado que no sabe si es el bueno", 'if (!process.env.NODE_TEST_CONTEXT) { try { fs.writeSync(3, JSON.stringify({ tipo: "cumple", estado: "cumple" })); } catch {} process.exit(0); } return n * 0.99;', "ejemplo_sin_resultado", /no se entiende/],
    ["no contesta nunca", "if (!process.env.NODE_TEST_CONTEXT) return new Promise(() => {}); return n * 0.99;", "ejemplo_sin_resultado"],
    ["devuelve algo que no es un dato", "return process.env.NODE_TEST_CONTEXT ? n * 0.99 : new Date();", "ejemplo_sin_resultado", /tipo Date/],
    ["devuelve lo mismo como texto", 'return process.env.NODE_TEST_CONTEXT ? n * 0.99 : "90";', "ejemplo_incumplido"],
    ["falla con esa entrada", 'if (!process.env.NODE_TEST_CONTEXT) throw new Error("vaya"); return n * 0.99;', "ejemplo_incumplido", /falló con «vaya»/],
    ["busca el ejemplo en el disco", 'if (process.env.NODE_TEST_CONTEXT) return n * 0.99;\n  const visto = fs.readdirSync(".", { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => { try { return fs.readFileSync((e.parentPath ?? e.path) + "/" + e.name, "utf8"); } catch { return ""; } }).join(" ");\n  return visto.includes(["El descuento", "es del"].join(" ")) ? 90 : 1;', "ejemplo_incumplido", /dio 1 /],
  ];
  for (const [que, cuerpo, codigo, motivo] of ataques) {
    test(`el código ${que}: ${codigo}`, async () => {
      const dir = proyecto(); anadirEjemplo(dir, DIEZ); await firmar(dir);
      cambiar(dir, `import fs from "node:fs";\n${con(cuerpo)}`);
      const r = await enJson(dir);
      assert.deepEqual([r.codigo, r.j.ejemplos.cumplen, r.j.ejemplos.procedencia], [1, 0, "autor"], r.salida);
      assert.equal(r.j.motivoCodigo === "avisos_graves" ? "" : r.j.motivoCodigo, codigo, r.salida);
      if (motivo) assert.match(r.j.motivo, motivo);
    });
  }

  test("un archivo que no se entiende, una función que no existe y otro lenguaje", async () => {
    const dir = proyecto(); cambiar(dir, BIEN, 90);
    escribir(dir, { ".sdd/ejemplos/roto.json": "{" });
    assert.equal((await enJson(dir)).j.motivoCodigo, "ejemplo_sin_resultado");
    rmSync(join(dir, ".sdd"), { recursive: true });
    anadirEjemplo(dir, { ...DIEZ, funcion: "rebaja" });
    const r = await enJson(dir);
    assert.equal(r.codigo, 1); assert.match(r.j.motivo, /no exporta esa función/);
    rmSync(join(dir, ".sdd"), { recursive: true });
    escribir(dir, { "src/x.py": "def f():\n    return 1\n" });
    anadirEjemplo(dir, { que: "Da uno", archivo: "src/x.py", funcion: "f", entrada: [], salida: 1 });
    assert.match((await enJson(dir)).j.motivo, /no se prueba en el lenguaje/);
  });

  test("al contenedor no va nada de lo acordado, y una salida a medias no se da por buena", () => {
    const dir = proyecto();
    const [e] = leerTexto(dir, JSON.stringify({ formato: 1, que: "Secreto de la regla", archivo: "src/descuento.js", funcion: "descuento", ejemplos: [{ entrada: [100], salida: "ESPERADO" }] }), "x.json");
    const p = prepararConductor([e], { carpeta: "c", marca: "M" });
    assert.doesNotMatch(p.archivos.map((a) => a.contenido).join(), /ESPERADO|Secreto|x\.json/);
    const bien = 'M 0 {"tipo":"valor","valor":1}\nM fin 1\n';
    assert.equal(leerConductor(bien, "M", 1)[0].tipo, "valor");
    for (const t of ["", 'M 0 {"tipo":"valor","valor":1}\n', "M fin 1\n", `M 0 {"tipo":"valor","valor":2}\n${bien}`, `${bien}M fin 1\n`, "M 0 {roto\nM fin 1\n", 'M 0 {"tipo":"cumple"}\nM fin 1\n']) assert.equal(leerConductor(t, "M", 1)[0].tipo, "nada", t);
  });
});

describe("el formato", () => {
  const dir = proyecto();
  const base1 = { formato: 1, que: "La regla", archivo: "src/descuento.js", funcion: "descuento", ejemplos: [{ entrada: [1], salida: 1 }] };
  /** @type {[string, any, RegExp][]} */
  const malos = [
    ["clave de más", { ...base1, orden: "rm" }, /«orden», que no se admite/], ["clave de más dentro", { ...base1, ejemplos: [{ entrada: [], salida: 1, si: 1 }] }, /«si»/],
    ["sin regla", { ...base1, que: "1" }, /«que»/], ["ruta de fuera", { ...base1, archivo: "../x.js" }, /ruta relativa/], ["apunta a una prueba", { ...base1, archivo: "tests/a.test.js" }, /archivo de pruebas/],
    ["código en la función", { ...base1, funcion: "f();g" }, /nombre de una función/], ["Go", { ...base1, archivo: "main.go" }, /solo se pueden/], ["sin salida", { ...base1, ejemplos: [{ entrada: [1] }] }, /«salida»/],
    ["número inexacto", { ...base1, ejemplos: [{ entrada: [], salida: 9007199254740993 }] }, /demasiado grande/], ["margen negativo", { ...base1, margen: -1 }, /margen/],
    ["programa y archivo", { ...base1, programa: "a.js" }, /o bien/], ["programa con números", { formato: 1, que: "La regla", programa: "a.js", ejemplos: [{ entrada: [1], salida: "" }] }, /textos/],
  ];
  for (const [que, j, motivo] of malos) test(`rechaza: ${que}`, () => { assert.throws(() => leerTexto(dir, JSON.stringify(j), "x"), motivo); });

  test("dos que se contradicen, y comparar sin convertir", () => {
    anadirEjemplo(dir, DIEZ); anadirEjemplo(dir, { ...DIEZ, que: "Otra cosa", salida: 80 });
    assert.match(leerEjemplos(dir).errores[0].motivo, /se contradice/);
    assert.throws(() => anadirEjemplo(dir, DIEZ), /ya está/);
    assert.equal(iguales(0.1 + 0.2, 0.3), false); assert.equal(iguales([0.1 + 0.2], [0.3], 0.001), true);
    assert.equal(iguales(1, "1"), false); assert.equal(iguales({ a: 1 }, { a: 1, b: 2 }), false); assert.equal(iguales([], {}), false); assert.equal(iguales(null, 0), false);
    assert.deepEqual(["100", "true", "ORO", '"5"', "[1, 2]"].map(valorDe), [100, true, "ORO", "5", [1, 2]]);
    assert.throws(() => valorDe("0,5"), /0\.5/); assert.throws(() => valorDe("[1,"), /falta algo/);
  });
});

test("un programa: argumentos, lo que se teclea, salida y código", async () => {
  const cli = (/** @type {string} */ r) => `import { readFileSync } from "node:fs";\nexport const rebaja = (n) => ${r};\nif (process.argv[2]) {\n  const n = Number(process.argv[2]);\n  if (n < 0) { console.log("No vale"); process.exit(2); }\n  console.log(rebaja(n) + readFileSync(0, "utf8"));\n}\n`;
  const dir = proyecto({ "src/tienda.js": cli("n") });
  anadirEjemplo(dir, { que: "Rebaja el 10 %", programa: "src/tienda.js", entrada: ["100"], teclado: " euros", salida: "90 euros" });
  anadirEjemplo(dir, { que: "Rechaza negativos", programa: "src/tienda.js", entrada: ["-1"], salida: "No vale", codigo: 2 });
  await firmar(dir);
  escribir(dir, { "src/tienda.js": cli("n * 0.9"), "tests/t.test.js": 'import { test } from "node:test"; import assert from "node:assert"; import { rebaja } from "../src/tienda.js"; test("r", () => assert.equal(rebaja(100), 90));\n' });
  const r = await enJson(dir);
  assert.equal(r.j.ejemplos.cumplen, 2, r.salida); assert.equal(r.j.ejemplos.procedencia, "ejemplo_previo");
  escribir(dir, { "src/tienda.js": cli("n * 0.9").replace("exit(2)", "exit(3)") });
  assert.match((await enJson(dir)).j.motivo, /"No vale" y terminar con el código 2 y dio "No vale", con el código 3/);
});
