// @ts-check
/**
 * CA-001-06 (E5-08), sin navegador: con pantalla en la especificación activa, `verificar` dice «pantalla sin revisar» hasta
 * que una persona, en una terminal y con código tecleado (ADR-81), marca que la vio. La marca se firma en el estado del
 * usuario y deja de valer si cambian la pantalla o la especificación. No cambia veredicto, código de salida ni JSON.
 */
import { test, describe, after } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { linkSync, mkdtempSync, mkdirSync, readFileSync, readdirSync, realpathSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { confirmarEnTerminal } from "../cli/comandos/confirmar-persona.js";
import { cmdVerificar, leerOpciones } from "../cli/verificar.js";
import { pantallaDe } from "../core/verificar/pantalla-vista.js";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const FIXTURE = join(RAIZ, "tests", "fixtures", "verificar-docker-falso.mjs");
const base = realpathSync(mkdtempSync(join(tmpdir(), "fragua-pantalla-")));
after(() => rmSync(base, { recursive: true, force: true }));
let n = 0;

const PASA = `import {test} from "node:test"; import assert from "node:assert"; test("ok", () => assert.equal(1, 1));`;

/** @param {{ pantalla?: boolean }} [o] */
function proyecto(o = {}) {
  const raiz = join(base, `p${++n}`);
  const dir = join(raiz, "proyecto");
  const spec = join(dir, ".sdd", "especificaciones", "001-a");
  mkdirSync(spec, { recursive: true });
  mkdirSync(join(dir, "tests"), { recursive: true });
  mkdirSync(join(dir, "public"), { recursive: true });
  writeFileSync(join(dir, "package.json"), JSON.stringify({ name: "demo", type: "module", scripts: { test: "node --test" } }));
  writeFileSync(join(dir, "tests", "a.test.js"), PASA);
  writeFileSync(join(dir, ".sdd", "estado.json"), JSON.stringify({ especificacion_activa: "001-a" }));
  writeFileSync(join(spec, "spec.md"), "# Algo\n");
  const archivos = o.pantalla === false ? ["src/suma.js"] : ["public/index.html"];
  writeFileSync(join(spec, ".estado-tareas.json"), JSON.stringify([{ id: "T1", archivos }]));
  if (o.pantalla !== false) {
    writeFileSync(join(dir, "public", "index.html"), "<!doctype html><title>a</title><script src=\"../app.js\"></script>");
    writeFileSync(join(dir, "app.js"), "// pinta\n");
  }
  return { raiz, dir, spec, env: { FRAGUA_HOME: join(raiz, "casa") } };
}

/** @param {ReturnType<typeof proyecto>} p @param {{ tty?: boolean, teclea?: string, ci?: boolean, args?: string[] }} [o] */
async function marcar(p, o = {}) {
  /** @type {string[]} */ const salida = [];
  /** @type {string[]} */ const errores = [];
  const tty = o.tty ?? true;
  const codigo = await cmdVerificar(["--cwd", p.dir, "--pantalla-vista", ...(o.args ?? [])], {
    salida: (t) => salida.push(t), errores: (t) => errores.push(t),
    persona: { stdin: { isTTY: tty }, stdout: { isTTY: tty }, env: { ...p.env, ...(o.ci ? { CI: "1" } : {}) }, confirmar: (escribir) => confirmarEnTerminal(escribir, { codigo: "ABCD", leerLinea: async () => o.teclea ?? "ABCD" }) },
  });
  return { codigo, texto: [...salida, ...errores].join("\n") };
}

const estado = async (/** @type {ReturnType<typeof proyecto>} */ p) => String(await pantallaDe(p.dir, p.env));

describe("CA-001-06: el aviso", () => {
  test("con pantalla y sin marca: «pantalla sin revisar», sin captura y con la orden", async () => {
    const t = await estado(proyecto());
    assert.match(t, /pantalla sin revisar/i);
    assert.match(t, /sin captura/i);
    assert.match(t, /fragua verificar --pantalla-vista/);
  });
  test("la marca «Pantalla:» de una tarea o de la especificación también cuenta, aunque aún no haya archivos", async () => {
    const p = proyecto({ pantalla: false });
    writeFileSync(join(p.spec, "spec.md"), "# Algo\n\nPantalla: inicio\n");
    assert.match(await estado(p), /pantalla sin revisar/i);
    const m = await marcar(p);
    assert.equal(m.codigo, 1);
    assert.match(m.texto, /no hay (ningún )?archivo/i);
  });
  test("sin pantalla no dice nada y no hay nada que marcar", async () => {
    const p = proyecto({ pantalla: false });
    assert.equal(await pantallaDe(p.dir, p.env), null);
    const m = await marcar(p);
    assert.equal(m.codigo, 1);
    assert.match(m.texto, /no tiene pantalla/i);
  });
});

describe("CA-001-06: la marca la pone solo una persona", () => {
  for (const [nombre, o] of /** @type {const} */ ([["sin terminal", { tty: false }], ["en integración continua", { ci: true }], ["con el código mal", { teclea: "ZZZZ" }]])) {
    test(`${nombre}: no marca`, async () => {
      const p = proyecto();
      const m = await marcar(p, o);
      assert.equal(m.codigo, 1, m.texto);
      assert.match(await estado(p), /sin revisar/i);
    });
  }
  test("con terminal y código: marca, fuera del proyecto, y el aviso cambia", async () => {
    const p = proyecto();
    const antes = readdirSync(join(p.dir, ".sdd")).sort();
    const m = await marcar(p);
    assert.equal(m.codigo, 0, m.texto);
    const t = await estado(p);
    assert.doesNotMatch(t, /sin revisar/i);
    assert.match(t, /vista por una persona.*sin captura/is);
    assert.deepEqual(readdirSync(join(p.dir, ".sdd")).sort(), antes, "no se escribe nada en el proyecto");
  });
  test("la orden de terminal, sin una persona delante, no marca", () => {
    const p = proyecto();
    const r = spawnSync(process.execPath, [join(RAIZ, "cli", "index.js"), "verificar", "--pantalla-vista", "--cwd", p.dir], { encoding: "utf8", env: { ...process.env, ...p.env }, timeout: 60_000 });
    assert.equal(r.status, 1, r.stdout + r.stderr);
    assert.match(r.stderr, /terminal real/);
  });
  test("un archivo de marca editado a mano no vale", async () => {
    const p = proyecto();
    await marcar(p);
    const casa = join(p.raiz, "casa", "integraciones");
    const carpeta = join(casa, readdirSync(casa)[0]);
    const archivo = join(carpeta, readdirSync(carpeta).find((f) => f.startsWith("pantalla-vista")) ?? "");
    const marca = JSON.parse(readFileSync(archivo, "utf8"));
    writeFileSync(archivo, JSON.stringify({ ...marca, cuando: "2000-01-01T00:00:00.000Z" }));
    assert.match(await estado(p), /sin revisar/i);
  });
  test("no se combina con otras opciones", () => {
    for (const a of [["--json"], ["--registrar"], ["--comando", "npm test"], ["--garantias"], ["--criterios"]]) {
      assert.ok("error" in leerOpciones(["--pantalla-vista", ...a]), a[0]);
    }
  });
});

describe("CA-001-06: la marca deja de valer si algo cambia", () => {
  for (const [nombre, ruta] of [["la pantalla", "public/index.html"], ["un guion que la pantalla carga", "app.js"], ["la especificación", ".sdd/especificaciones/001-a/spec.md"], ["aparece otro archivo de pantalla", "public/otra.css"]]) {
    test(nombre, async () => {
      const p = proyecto();
      await marcar(p);
      writeFileSync(join(p.dir, ruta), "<p>cambio</p>\n");
      assert.match(await estado(p), /sin revisar/i);
    });
  }
});

describe("CA-001-06: `verificar` no cambia veredicto, código ni JSON", () => {
  test("el aviso sale por la salida normal y, con --json, por la de errores", () => {
    const p = proyecto();
    const temporal = join(p.raiz, "tmp");
    mkdirSync(temporal, { recursive: true });
    const correr = (/** @type {string[]} */ args) => {
      const { NODE_TEST_CONTEXT: _o, ...heredado } = process.env;
      return spawnSync(process.execPath, [FIXTURE, "--cwd", p.dir, ...args], {
        encoding: "utf8", timeout: 120_000,
        env: { ...heredado, ...p.env, TEMP: temporal, TMP: temporal, TMPDIR: temporal, FALSO_REGISTRO: join(p.raiz, "docker.jsonl") },
      });
    };
    const texto = correr([]);
    assert.equal(texto.status, 0, texto.stdout + texto.stderr);
    assert.match(texto.stdout, /pantalla sin revisar/i);
    const json = correr(["--json"]);
    assert.equal(json.status, 0);
    assert.equal(JSON.parse(json.stdout).veredicto, "pasa");
    assert.doesNotMatch(json.stdout, /pantalla/i);
    assert.match(json.stderr, /pantalla sin revisar/i);
  });
});

describe("CA-001-06: la línea de órdenes entrega la confirmación", () => {
  test("cli/index.js pasa la confirmación por código a `verificar`", () => {
    const t = readFileSync(join(RAIZ, "cli", "index.js"), "utf8");
    assert.match(t, /confirmar-persona\.js"\)\)\.confirmarEnTerminal/);
    assert.match(t, /cmdVerificar\(args\.slice\(1\), \{ persona \}\)/);
  });
});

/** Un PNG mínimo con la estructura completa (firma, IHDR, IDAT, IEND). @param {number} ancho */
function png(ancho) {
  const trozo = (/** @type {string} */ tipo, /** @type {Buffer} */ datos) => {
    const b = Buffer.alloc(12 + datos.length);
    b.writeUInt32BE(datos.length, 0); b.write(tipo, 4, "latin1"); datos.copy(b, 8);
    return b;
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(ancho, 0); ihdr.writeUInt32BE(800, 4); ihdr[8] = 8; ihdr[9] = 2;
  return Buffer.concat([Buffer.from("89504e470d0a1a0a", "hex"), trozo("IHDR", ihdr), trozo("IDAT", Buffer.from([0x78, 0x9c, 3, 0, 0, 0, 0, 1])), trozo("IEND", Buffer.alloc(0))]);
}

/** Un JPEG mínimo: SOI, APP0, SOF0, SOS, datos y EOI. @param {number} ancho */
function jpeg(ancho) {
  const sof = Buffer.from([0xff, 0xc0, 0, 11, 8, 3, 32, 0, 0, 1, 1, 0x11, 0]);
  sof.writeUInt16BE(ancho, 7);
  return Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 4, 0, 0]), sof, Buffer.from([0xff, 0xda, 0, 8, 1, 1, 0, 0, 63, 0, 0x12, 0x34, 0xff, 0xd9])]);
}

function conCapturas() {
  const p = proyecto();
  mkdirSync(join(p.dir, "capturas"));
  writeFileSync(join(p.dir, "capturas", "movil.png"), png(390));
  writeFileSync(join(p.dir, "capturas", "ancha.jpg"), jpeg(1280));
  return p;
}
const DOS = ["--capturas", "capturas/ancha.jpg,capturas/movil.png"];

/** El archivo de la marca en el estado del usuario. @param {ReturnType<typeof proyecto>} p */
function archivoDeMarca(p) {
  const casa = join(p.raiz, "casa", "integraciones");
  const carpeta = join(casa, readdirSync(casa)[0]);
  return join(carpeta, readdirSync(carpeta).find((f) => f.startsWith("pantalla-vista")) ?? "");
}
const marcaGuardada = (/** @type {ReturnType<typeof proyecto>} */ p) => JSON.parse(readFileSync(archivoDeMarca(p), "utf8"));

describe("CA-001-10: capturas que aporta la persona", () => {
  test("dos imágenes de anchos distintos: la marca guarda ruta, huella y ancho, y `verificar` lo dice", async () => {
    const p = conCapturas();
    const m = await marcar(p, { args: DOS });
    assert.equal(m.codigo, 0, m.texto);
    const c = marcaGuardada(p).capturas;
    assert.deepEqual(c.map((/** @type {any} */ x) => [x.ruta, x.ancho]), [["capturas/movil.png", 390], ["capturas/ancha.jpg", 1280]]);
    assert.equal(c[0].huella, createHash("sha256").update(png(390)).digest("hex"));
    const t = await estado(p);
    assert.match(t, /con dos capturas aportadas por la persona \(390 y 1280 px\)/);
    assert.match(t, /Fragua no las tomó ni comprueba qué muestran/);
    assert.doesNotMatch(t, /sin captura/i);
  });

  for (const [nombre, preparar] of /** @type {const} */ ([["falta", (/** @type {string} */ r) => unlinkSync(r)], ["cambió", (/** @type {string} */ r) => writeFileSync(r, png(391))]])) {
    test(`si una ${nombre}, lo dice y no afirma que las capturas estén`, async () => {
      const p = conCapturas();
      await marcar(p, { args: DOS });
      preparar(join(p.dir, "capturas", "movil.png"));
      const t = await estado(p);
      assert.match(t, /capturas\/movil\.png.*(falta|cambi)/is);
      assert.doesNotMatch(t, /con dos capturas/i);
      assert.match(t, /vista por una persona/i);
    });
  }

  test("una marca sin capturas sigue valiendo y dice «sin captura»", async () => {
    const p = conCapturas();
    await marcar(p);
    assert.equal("capturas" in marcaGuardada(p), false);
    assert.match(await estado(p), /vista por una persona.*sin captura/is);
  });

  test("una captura retocada en la marca no vale", async () => {
    const p = conCapturas();
    await marcar(p, { args: DOS });
    const marca = marcaGuardada(p);
    marca.capturas[0].ancho = 320;
    writeFileSync(archivoDeMarca(p), JSON.stringify(marca));
    assert.match(await estado(p), /sin revisar/i);
  });

  const BUENA = "capturas/movil.png";
  const x = (/** @type {Buffer|string} */ datos) => (/** @type {ReturnType<typeof proyecto>} */ p) => writeFileSync(join(p.dir, "capturas", "x.png"), datos);
  /** @type {[string, string, RegExp, ((p: ReturnType<typeof proyecto>) => void)?][]} */
  const RECHAZOS = [
    ["solo una", BUENA, /exactamente dos/],
    ["tres", `${BUENA},capturas/ancha.jpg,${BUENA}`, /exactamente dos/],
    ["dos del mismo ancho", `${BUENA},${BUENA}`, /mismo ancho/],
    ["no existe", `${BUENA},capturas/no.png`, /no existe/],
    ["vacía", `${BUENA},capturas/x.png`, /vac[ií]/, x("")],
    ["PNG truncado", `${BUENA},capturas/x.png`, /incompleta/, x(png(1280).subarray(0, 40))],
    ["JPEG truncado", `${BUENA},capturas/x.png`, /incompleta/, x(jpeg(1280).subarray(0, -2))],
    ["de otro tipo", `${BUENA},capturas/x.png`, /no es una imagen PNG o JPEG/, x("GIF89a y algo más de texto")],
    ["de ancho cero", `${BUENA},capturas/x.png`, /incompleta/, x(png(0))],
    ["enorme", `${BUENA},capturas/x.png`, /demasiado grande/, x(Buffer.concat([png(1280), Buffer.alloc(10 * 1024 * 1024)]))],
    ["una carpeta", `${BUENA},capturas`, /no es un archivo/],
    ["fuera del proyecto", `${BUENA},../fuera.png`, /fuera del proyecto/, (p) => writeFileSync(join(p.raiz, "fuera.png"), png(1280))],
    ["ruta absoluta", `${BUENA},/fuera.png`, /relativa al proyecto/],
    ["ruta vetada", `${BUENA},.sdd/x.png`, /vetada/, (p) => writeFileSync(join(p.dir, ".sdd", "x.png"), png(1280))],
    ["a través de un enlace", `${BUENA},atajo/ancha.jpg`, /enlace/, (p) => symlinkSync(join(p.dir, "capturas"), join(p.dir, "atajo"), "junction")],
    ["un enlace duro", `${BUENA},capturas/x.png`, /enlace/, (p) => { writeFileSync(join(p.raiz, "otro.png"), png(1280)); linkSync(join(p.raiz, "otro.png"), join(p.dir, "capturas", "x.png")); }],
    ["el archivo .env", `${BUENA},.env`, /vetada/, (p) => writeFileSync(join(p.dir, ".env"), "CLAVE=no-debe-salir\n")],
  ];
  for (const [nombre, lista, mensaje, preparar] of RECHAZOS) {
    test(`${nombre}: se rechaza, no marca y sale con 1`, async () => {
      const p = conCapturas();
      preparar?.(p);
      const m = await marcar(p, { args: ["--capturas", lista] });
      assert.equal(m.codigo, 1, m.texto);
      assert.match(m.texto, /No se ha marcado nada/);
      assert.match(m.texto, mensaje);
      assert.doesNotMatch(m.texto, /no-debe-salir|algo más de texto/);
      assert.match(await estado(p), /sin revisar/i);
    });
  }

  test("captura real de más de 2 MB: se admite", async () => {
    const p = conCapturas();
    const base = png(1280);
    const relleno = Buffer.alloc(12 + 3 * 1024 * 1024);
    relleno.writeUInt32BE(relleno.length - 12, 0); relleno.write("IDAT", 4, "latin1");
    writeFileSync(join(p.dir, "capturas", "x.png"), Buffer.concat([base.subarray(0, -12), relleno, base.subarray(-12)]));
    const m = await marcar(p, { args: ["--capturas", "capturas/movil.png,capturas/x.png"] });
    assert.equal(m.codigo, 0, m.texto);
  });

  test("cortada en cualquier punto, se rechaza sin excepción", async () => {
    for (const [nombre, entera] of /** @type {const} */ ([["x.png", png(1280)], ["x.jpg", jpeg(1280)]])) {
      const p = conCapturas();
      for (let largo = 0; largo < entera.length; largo++) {
        writeFileSync(join(p.dir, "capturas", nombre), entera.subarray(0, largo));
        const m = await marcar(p, { args: ["--capturas", `capturas/movil.png,capturas/${nombre}`] });
        assert.equal(m.codigo, 1, `${nombre} a ${largo} bytes: ${m.texto}`);
        assert.match(m.texto, /No se ha marcado nada/);
      }
    }
  });

  test("sin terminal, en CI o con el código mal tampoco marca con capturas", async () => {
    for (const o of [{ tty: false }, { ci: true }, { teclea: "ZZZZ" }]) {
      const p = conCapturas();
      const m = await marcar(p, { ...o, args: DOS });
      assert.equal(m.codigo, 1, m.texto);
      assert.match(await estado(p), /sin revisar/i);
    }
  });

  for (const [nombre, ruta, datos] of /** @type {const} */ ([["la pantalla", "public/index.html", "<p>otra</p>"], ["una captura", "capturas/movil.png", png(400)]])) {
    test(`si cambia ${nombre} mientras se teclea el código, no marca`, async () => {
      const p = conCapturas();
      /** @type {string[]} */ const errores = [];
      const codigo = await cmdVerificar(["--cwd", p.dir, "--pantalla-vista", ...DOS], {
        salida: () => {}, errores: (t) => errores.push(t),
        persona: { stdin: { isTTY: true }, stdout: { isTTY: true }, env: p.env, confirmar: async () => { writeFileSync(join(p.dir, ruta), datos); return true; } },
      });
      assert.equal(codigo, 1);
      assert.match(errores.join("\n"), /cambi/);
      assert.match(await estado(p), /sin revisar/i);
    });
  }

  test("--capturas sin --pantalla-vista es error de uso", () => {
    for (const a of [[], ["--json"], ["--criterios"], ["--revision-estatica"]]) {
      const o = leerOpciones([...a, "--capturas", "a.png,b.png"]);
      assert.ok("error" in o && /--capturas solo tiene sentido con --pantalla-vista/.test(o.error), a[0]);
    }
  });
});
