// @ts-check
/**
 * Spec 2026-12-29-lo-pedido-frente-a-lo-comprobado: lo que se ve en la pantalla se prueba en un navegador real.
 * Los navegadores se abren de verdad, sin ventana y de uno en uno; sin Chrome, Edge ni Chromium esa parte se salta.
 */
import "./helpers-sin-residuos.js";
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createServer } from "node:http";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join } from "node:path";

const casa = realpathSync.native(mkdtempSync(join(tmpdir(), "pedido-casa-")));
process.env.FORGE_HOME = casa;
delete process.env.FRAGUA_HOME;

const { cmdPedido } = await import("../cli/comandos/pedido.js");
const { buscarNavegadorInstalado, abrirSinVentana, sePermite } = await import("../core/pedido/navegador.js");
const { contiene, recorrer } = await import("../core/pedido/recorrer.js");
const { servirCarpeta } = await import("../core/abrir/servidor-estatico.js");
const { rutaDeEstado } = await import("../core/estado-usuario.js");
const { rutaDeSistema } = await import("../core/programas.js");

const instalado = buscarNavegadorInstalado(process.cwd());
const SIN = instalado ? false : "no hay Chrome, Edge ni Chromium en este equipo";

const SPEC = `# Lista de la compra

- **CA-001-01** Lo que apunto se guarda y sigue ahí cuando vuelvo a abrir la página. [pantalla]
- **CA-001-02** Veo el título «Mi lista». [pantalla]
`;
const PASOS = { criterio: "CA-001-01", pasos: [{ abrir: "/" }, { escribir: "Comprar pan {unico}", en: "Nueva tarea" }, { pulsar: "Guardar" }, { esperar_texto: "Guardado" }, { recargar: true }, { comprobar_texto: "Comprar pan {unico}" }] };
/** La misma página; solo cambia si lo apuntado se guarda de verdad. @param {boolean} guarda */
const PAGINA = (guarda) => `<!doctype html><meta charset="utf-8"><title>x</title><h1>Mi lista</h1>
<label for="t">Nueva tarea</label> <input id="t"> <button onclick="apuntar()">Guardar</button> <p id="aviso"></p><ul id="l"></ul>
<script>
const lista = JSON.parse(localStorage.getItem("l") ?? "[]");
const pintar = () => { document.getElementById("l").innerHTML = ""; for (const x of lista) { const li = document.createElement("li"); li.textContent = x; document.getElementById("l").append(li); } };
function apuntar() { lista.push(document.getElementById("t").value); ${guarda ? 'localStorage.setItem("l", JSON.stringify(lista));' : ""} pintar(); document.getElementById("aviso").textContent = "Guardado"; }
pintar();
</script>`;

/** @param {Record<string, string>} archivos @param {string} [spec] */
function proyecto(archivos, spec = SPEC) {
  const d = realpathSync.native(mkdtempSync(join(tmpdir(), "pedido con espacio y tílde ")));
  const todo = { ".sdd/estado.json": JSON.stringify({ schemaVersion: "1.0", pipeline_step: "code", spec_activa: "s1" }), ".sdd/especificaciones/s1/spec.md": spec, ...archivos };
  for (const [r, t] of Object.entries(todo)) { mkdirSync(dirname(join(d, r)), { recursive: true }); writeFileSync(join(d, r), t); }
  return d;
}
/** @param {string[]} args @param {Parameters<typeof cmdPedido>[1]} [o] */
async function pedido(args, o) {
  /** @type {string[]} */ const out = []; /** @type {string[]} */ const err = [];
  const { log, error } = console;
  console.log = (...a) => { out.push(a.join(" ")); };
  console.error = (...a) => { err.push(a.join(" ")); };
  try { return { codigo: await cmdPedido(args, o), out: out.join("\n"), err: err.join("\n") }; } finally { console.log = log; console.error = error; }
}
/** @param {string} d @param {string} id */
async function filaDe(d, id) {
  const r = await pedido(["--json", "--cwd", d]);
  return JSON.parse(r.out).filas.find((/** @type {any} */ f) => f.criterio === id);
}
/** Los navegadores de Fragua que siguen en marcha en Windows (o en Linux y macOS). */
function navegadoresVivos() {
  const r = process.platform === "win32"
    ? spawnSync(rutaDeSistema("WindowsPowerShell\\v1.0\\powershell.exe"), ["-NoProfile", "-Command", "Get-CimInstance Win32_Process | Where-Object { $_.Name -ne 'powershell.exe' -and $_.CommandLine -match 'user-data-dir=\\S*fragua-navegador-' } | ForEach-Object { $_.CommandLine }"], { encoding: "utf8" })
    : spawnSync("ps", ["-A", "-o", "args="], { encoding: "utf8" });
  return r.stdout.split("\n").filter((l) => l.includes("fragua-navegador-") && l.includes(basename(tmpdir())));
}
const perfiles = () => readdirSync(tmpdir()).filter((n) => n.startsWith("fragua-navegador-"));

describe("criterio de aceptación: dice «Guardado» y pierde el dato", { skip: SIN }, () => {
  test("la que pierde el dato sale NO CUMPLE, con captura y sin jerga; arreglada, sale COMPROBADO", async () => {
    const d = proyecto({ "index.html": PAGINA(false), "tests/navegador/CA-001-01.json": JSON.stringify(PASOS) });
    const mal = await pedido(["--probar", "--cwd", d]);
    assert.equal(mal.codigo, 1, mal.out);
    assert.match(mal.out, /✗ NO CUMPLE {2}Lo que apunto se guarda y sigue ahí cuando vuelvo a abrir la página\./);
    assert.match(mal.out, /Al volver a abrir la página, «Comprar pan \w+» ya no está\. La aplicación había mostrado «Guardado», pero no lo había guardado\./);
    assert.doesNotMatch(mal.out, /localStorage|DOM|CDP|selector|assert|timeout|null|undefined/i);
    const f = await filaDe(d, "CA-001-01");
    assert.equal(f.estado, "no_cumple");
    assert.ok(f.capturas.length > 0);
    for (const c of f.capturas) {
      assert.equal(readFileSync(c).subarray(1, 4).toString(), "PNG");
      assert.ok(!c.startsWith(d), "la captura no queda en el proyecto");
    }
    assert.match(mal.out, /Captura: .*CA-001-01-\d\.png/);
    assert.match(mal.out, /Pueden enseñar datos/);
    assert.match(mal.out, /\? MÍRALO TÚ {2}Veo el título «Mi lista»\./, "lo que no tiene pasos no sale en verde");

    writeFileSync(join(d, "index.html"), PAGINA(true));
    assert.equal((await filaDe(d, "CA-001-01")).estado, "sin_comprobar", "al cambiar el código, lo anterior ya no vale");
    const bien = await pedido(["--probar", "--cwd", d]);
    assert.equal(bien.codigo, 0, bien.out);
    assert.match(bien.out, /✓ COMPROBADO {2}Lo que apunto se guarda/);

    // Un resultado guardado no vale para otros pasos, otro criterio ni con la firma retocada
    writeFileSync(join(d, "tests/navegador/CA-001-01.json"), JSON.stringify({ ...PASOS, pasos: [...PASOS.pasos, { comprobar_texto: "Mi lista" }] }));
    assert.equal((await filaDe(d, "CA-001-01")).estado, "sin_comprobar");
    writeFileSync(join(d, "tests/navegador/CA-001-01.json"), JSON.stringify(PASOS));
    assert.equal((await filaDe(d, "CA-001-01")).estado, "comprobado");
    const estado = rutaDeEstado(d);
    const guardado = join(estado, readdirSync(estado).find((n) => n.startsWith("pedido-")) ?? "");
    writeFileSync(guardado, readFileSync(guardado, "utf8").replace("se vio", "se  vio"));
    assert.equal((await filaDe(d, "CA-001-01")).estado, "sin_comprobar");

    assert.deepEqual(perfiles(), [], "el perfil temporal se borra");
    assert.deepEqual(navegadoresVivos(), []);
  });
});

describe("el navegador no sale de la aplicación", { skip: SIN }, () => {
  test("ni peticiones, ni ventanas, ni avisos, ni páginas colgadas; y al cerrar no queda nada", async () => {
    /** @type {string[]} */ const llego = [];
    // 127.0.0.2 hace de «sitio de fuera»: no es la dirección de la aplicación. macOS no la tiene: allí solo cuenta lo bloqueado
    const anota = (/** @type {string} */ quien) => { const s = createServer((q, r) => { llego.push(`${quien} ${q.url}`); r.setHeader("Access-Control-Allow-Origin", "*"); r.end("<h1>fuera</h1>"); }); s.on("upgrade", (q, c) => { llego.push(`${quien} ws ${q.url}`); c.destroy(); }); return s; };
    const fuera = anota("fuera"); const vecino = anota("vecino");
    const escuchar = (/** @type {import("node:http").Server} */ s, /** @type {string} */ h) => new Promise((r) => { s.once("error", () => r(0)); s.listen(0, h, () => r(/** @type {any} */ (s.address()).port)); });
    const pf = await escuchar(fuera, "127.0.0.2") || 9; const pv = await escuchar(vecino, "127.0.0.1");
    const F = `127.0.0.2:${pf}`; const V = `127.0.0.1:${pv}`;
    const raiz = proyecto({
      "index.html": `<!doctype html><meta charset="utf-8"><h1>Inicio</h1>
<img src="http://${F}/img"><iframe src="http://${F}/marco"></iframe><script src="http://${F}/guion.js"></script><link rel="stylesheet" href="http://${F}/estilo.css">
<a href="http://${F}/enlace">Salir</a> <a href="http://${F}/otra" target="_blank">Otra ventana</a>
<form action="http://${F}/formulario" method="post"><input type="hidden" name="a" value="b"><button>Enviar</button></form><p id="r">pendiente</p>
<script>
for (const h of ["${F}", "${V}", "fuera.example"]) {
  try { const w = new WebSocket("ws://" + h + "/ws"); w.onerror = () => {}; } catch {}
  navigator.sendBeacon("http://" + h + "/baliza", "x"); fetch("http://" + h + "/fetch", { mode: "no-cors" }).catch(() => {});
  try { new EventSource("http://" + h + "/sse"); } catch {}
}
const obrero = new Worker(URL.createObjectURL(new Blob(['fetch("http://${F}/obrero").catch(() => {}); try { new WebSocket("ws://${F}/ws-obrero"); } catch {} postMessage(1)'])));
obrero.onmessage = () => setTimeout(() => { document.getElementById("r").textContent = "intentado"; }, 500);
</script>`,
      "redirige.html": `<meta http-equiv="refresh" content="0;url=http://${F}/redirigida"><p>voy</p>`,
      "avisos.html": `<!doctype html><button onclick="alert('Pedido recibido')">Pedir</button><button onclick="if (confirm('¿Borrar?')) document.body.append('Borrado del todo')">Borrar</button>`,
      "colgada.html": `<!doctype html><h1>Hola</h1><button onclick="for(;;);">Colgar</button>`,
      "vacia.html": `<!doctype html><script>throw new Error("x")</script>`,
      "tapada.html": `<!doctype html><button>Comprar</button><div style="position:fixed;inset:0;background:red"></div>`,
      "campos.html": `<!doctype html><meta charset="utf-8"><label>Fecha <input type="date" id="f"></label><label>Color <select id="c"><option>rojo</option><option>verde</option></select></label><textarea placeholder="Notas"></textarea><input type="password" aria-label="Clave" value="nadie-debe-verla">
<button onclick="r.textContent = 'Datos: ' + f.value + ' ' + c.value + ' ' + document.querySelector('textarea').value">Ver</button><p id="r"></p><input value="ya escrito">`,
    });
    const s = await servirCarpeta({ raiz, puertos: [0] });
    const n = await abrirSinVentana({ ruta: /** @type {any} */ (instalado).ruta, cwd: raiz, url: s.url, programa: false });
    const hacer = (/** @type {any[]} */ pasos) => recorrer(n, { url: s.url, programa: false, pasos });
    const A = (/** @type {string} */ accion, /** @type {string} */ valor) => ({ accion, valor });
    try {
      const orden = /** @type {any} */ (n.hijo).spawnargs.join(" ");
      assert.match(orden, /--remote-debugging-pipe/);
      assert.doesNotMatch(orden, /--remote-debugging-port|--no-sandbox/);

      const uno = await hacer([A("abrir", "/"), A("comprobar_texto", "intentado"), A("comprobar_texto", "Inicio")]);
      assert.equal(uno.estado, "comprobado", uno.motivo);
      assert.ok(uno.bloqueado.includes(F) && uno.bloqueado.includes("fuera.example") && uno.bloqueado.includes(V), uno.bloqueado.join());
      const sale = await hacer([A("abrir", "/"), A("pulsar", "Salir"), A("comprobar_texto", "fuera")]);
      assert.equal(sale.estado, "miralo_tu");
      assert.match(sale.motivo, /internet/);
      await hacer([A("abrir", "/"), A("pulsar", "Otra ventana"), A("pulsar", "Enviar"), A("comprobar_texto", "fuera")]);
      await hacer([A("abrir", "/redirige.html"), A("comprobar_texto", "fuera")]);
      assert.deepEqual(llego, [], "no llega nada a otro sitio, ni a otro programa de este equipo");

      const avisos = await hacer([A("abrir", "/avisos.html"), A("pulsar", "Pedir"), A("comprobar_texto", "Pedido recibido"), A("pulsar", "Borrar"), A("comprobar_texto", "Borrado del todo")]);
      assert.equal(avisos.estado, "comprobado", avisos.motivo);

      const vacia = await hacer([A("abrir", "/vacia.html"), A("pulsar", "Entrar"), A("comprobar_texto", "x")]);
      assert.deepEqual([vacia.estado, vacia.motivo], ["no_cumple", "La pantalla sale vacía."]);
      const tapada = await hacer([A("abrir", "/tapada.html"), A("pulsar", "Comprar"), A("comprobar_texto", "x")]);
      assert.equal(tapada.estado, "miralo_tu");
      assert.match(tapada.motivo, /algo encima/);
      const falta = await hacer([A("abrir", "/avisos.html"), A("pulsar", "Comprar"), A("comprobar_texto", "x")]);
      assert.equal(falta.estado, "miralo_tu", "que no se encuentre un botón puede ser culpa de los pasos");
      assert.equal((await hacer([A("abrir", "/no-esta.html"), A("comprobar_texto", "x")])).estado, "miralo_tu");

      const campos = await hacer([A("abrir", "/campos.html"), { accion: "escribir", en: "Fecha", valor: "2026-12-30" }, { accion: "escribir", en: "Color", valor: "verde" }, { accion: "escribir", en: "Notas", valor: "eñe «sí»" }, A("pulsar", "Ver"), A("comprobar_texto", "Datos: 2026-12-30 verde eñe «sí»")]);
      assert.equal(campos.estado, "comprobado", campos.motivo);
      assert.equal((await hacer([A("abrir", "/campos.html"), A("comprobar_texto", "ya escrito")])).estado, "comprobado");
      assert.equal((await hacer([A("abrir", "/campos.html"), A("comprobar_texto", "nadie-debe-verla")])).estado, "no_cumple", "una contraseña no se lee");
      const escrito = await hacer([A("abrir", "/campos.html"), { accion: "escribir", en: "Notas", valor: "solo escrito" }, A("comprobar_texto", "solo escrito")]);
      assert.equal(escrito.estado, "no_cumple", "lo que sigue en el campo donde se escribió no cuenta como hecho");
      const deAntes = await hacer([A("abrir", "/avisos.html"), A("pulsar", "Pedir"), A("comprobar_texto", "Pedir")]);
      assert.equal(deAntes.estado, "miralo_tu");
      assert.match(deAntes.motivo, /ya se veía antes/);

      const colgada = await hacer([A("abrir", "/colgada.html"), A("pulsar", "Colgar"), A("comprobar_texto", "x")]);
      assert.equal(colgada.estado, "miralo_tu", colgada.motivo);
      assert.equal((await hacer([A("abrir", "/avisos.html"), A("comprobar_texto", "Pedir")])).estado, "comprobado", "una página colgada no estropea la siguiente");
    } finally {
      const c = await n.cerrar();
      await s.cerrar();
      for (const x of [fuera, vecino]) { x.closeAllConnections(); x.close(); }
      assert.deepEqual(c, { procesosCerrados: true, perfilBorrado: true });
    }
    assert.deepEqual(perfiles(), []);
    assert.deepEqual(navegadoresVivos(), []);
  });
});

const vivo = (/** @type {number} */ pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
const esperar = async (/** @type {() => boolean} */ f, ms = 60_000) => { const t = Date.now(); while (!f() && Date.now() - t < ms) await new Promise((r) => setTimeout(r, 50)); return f(); };

describe("una aplicación con su programa", { skip: SIN }, () => {
  const SERVIDOR = `const http = require("http"), fs = require("fs");
fs.writeFileSync("pid.txt", String(process.pid));
const leer = () => { try { return JSON.parse(fs.readFileSync("datos.json", "utf8")); } catch { return []; } };
http.createServer((q, r) => {
  let t = ""; q.on("data", (d) => { t += d; }); q.on("end", () => {
    if (q.method === "POST") { const l = leer(); l.push(new URLSearchParams(t).get("t")); setTimeout(() => { fs.writeFileSync("datos.json", JSON.stringify(l)); r.writeHead(303, { Location: "/" }); r.end(); }, 400); return; }
    r.setHeader("Content-Type", "text/html; charset=utf-8");
    r.end("<h1>Mi lista</h1><form method=post><input name=t placeholder='Nueva tarea'><button>Guardar</button></form><p>" + leer().join("</p><p>") + "</p>");
  });
}).listen(process.env.PORT);`;
  const archivos = { "s.js": SERVIDOR, "package.json": JSON.stringify({ scripts: { start: "node s.js" } }), "tests/navegador/CA-001-01.json": JSON.stringify({ ...PASOS, pasos: PASOS.pasos.filter((p) => !("esperar_texto" in p)) }) };

  test("con permiso: guarda en su archivo, sale comprobado, sigue valiendo y no queda en marcha", async () => {
    const d = proyecto(archivos);
    const r = await pedido(["--probar", "--json", "--cwd", d], { confirmar: async () => true });
    assert.equal(r.codigo, 0, r.out + r.err);
    const l = JSON.parse(r.out);
    assert.equal(l.filas[0].estado, "comprobado", JSON.stringify(l.filas[0]));
    assert.match(r.err, /se queda en los datos de la aplicación/);
    assert.equal(JSON.parse(readFileSync(join(d, "datos.json"), "utf8")).length, 1);
    assert.equal(vivo(Number(readFileSync(join(d, "pid.txt"), "utf8"))), false);
    assert.deepEqual(perfiles(), []);
  });

  test("si se deja a medias, no anota nada y lo cierra todo", async () => {
    const d = proyecto(archivos);
    /** @type {(v: "cierre") => void} */ let cerrar = () => {};
    const llega = /** @type {Promise<"cierre">} */ (new Promise((r) => { cerrar = r; }));
    const p = pedido(["--probar", "--cwd", d], { confirmar: async () => true, cierre: { llega, soltar: () => {} } });
    assert.ok(await esperar(() => perfiles().length > 0));
    cerrar("cierre");
    const r = await p;
    assert.equal(r.codigo, 1);
    assert.match(r.out, /Se dejó a medias: no se ha anotado nada/);
    assert.equal((await filaDe(d, "CA-001-01")).estado, "sin_comprobar");
    assert.equal(vivo(Number(readFileSync(join(d, "pid.txt"), "utf8"))), false);
    assert.deepEqual(perfiles(), []);
    assert.deepEqual(navegadoresVivos(), []);
  });
});
