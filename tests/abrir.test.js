// @ts-check
/**
 * Spec 2026-12-29-abrir-y-avisar-antes, HU-001: `fragua abrir`. El servidor se ataca con peticiones escritas a mano (un cliente
 * HTTP normal corrige las rutas antes de enviarlas) y los programas de ejemplo se arrancan de verdad. Sin navegador ni red.
 */
import "./helpers-sin-residuos.js";
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { spawn, spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, symlinkSync, writeFileSync } from "node:fs";
import * as net from "node:net";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

import { cmdAbrir } from "../cli/comandos/abrir.js";
import { abrirNavegador } from "../cli/comandos/navegador.js";
import { arranqueDelPlan, comoAbrir, direccionLocal, puertosDe } from "../core/abrir/como-abrir.js";
import { direccionesEn, prepararOrden, puertoLibre, sinEscapes } from "../core/abrir/lanzar.js";
import { servirCarpeta } from "../core/abrir/servidor-estatico.js";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const CLI = join(RAIZ, "cli", "index.js");
const WINDOWS = process.platform === "win32";

/** @param {Record<string, string>} archivos */
function proyecto(archivos) {
  const d = realpathSync.native(mkdtempSync(join(tmpdir(), "abrir con espacio y tílde ")));
  for (const [r, t] of Object.entries(archivos)) { mkdirSync(dirname(join(d, r)), { recursive: true }); writeFileSync(join(d, r), t); }
  return d;
}
/** Una petición tal cual, byte a byte. @param {number} puerto @param {string} ruta @param {{ metodo?: string, host?: string }} [o] @returns {Promise<{ codigo: number, cabeceras: string, cuerpo: string }>} */
const crudo = (puerto, ruta, o = {}) => new Promise((bien, mal) => {
  const s = net.connect(puerto, "127.0.0.1", () => s.write(`${o.metodo ?? "GET"} ${ruta} HTTP/1.1\r\nHost: ${o.host ?? `127.0.0.1:${puerto}`}\r\nConnection: close\r\n\r\n`));
  let t = "";
  s.setEncoding("utf8");
  s.on("data", (d) => { t += d; });
  s.on("error", mal);
  s.on("close", () => { const [cabeceras, ...r] = t.split("\r\n\r\n"); bien({ codigo: Number(/^HTTP\/1\.1 (\d+)/.exec(t)?.[1]), cabeceras, cuerpo: r.join("\r\n\r\n") }); });
});
/** Junta lo que la orden escribe. @template T @param {() => Promise<T>} f */
async function oyendo(f) {
  /** @type {string[]} */ const l = [];
  const log = console.log;
  console.log = (...a) => { l.push(a.join(" ")); };
  try { return { r: await f(), texto: () => l.join("\n") }; } finally { console.log = log; }
}
function cierreAMano() {
  /** @type {(v: "cierre") => void} */ let cerrar = () => {};
  const llega = /** @type {Promise<"cierre">} */ (new Promise((r) => { cerrar = r; }));
  return { cierre: { llega, soltar: () => {} }, cerrar: () => cerrar("cierre") };
}
const vivo = (/** @type {number} */ pid) => { try { process.kill(pid, 0); return true; } catch { return false; } };
const esperar = async (/** @type {() => boolean} */ f, ms = 10_000) => { const t = Date.now(); while (!f() && Date.now() - t < ms) await new Promise((r) => setTimeout(r, 50)); return f(); };
const CLAVE = "CLAVE-QUE-NO-DEBE-SALIR";

describe("CA-001-02: el servidor de páginas no enseña lo que no debe", () => {
  const PAGINA = {
    "index.html": "<h1>hola</h1>", "css/a b.css": "b{}", "sub/index.html": "sub", "vacia/x.txt": "x", "ñandú.txt": "sí", "vacio.txt": "",
    ".env": CLAVE, ".env.local": CLAVE, ".sdd/estado.json": CLAVE, ".git/config": CLAVE, "sub/.oculto/x.txt": CLAVE, "sub/.htpasswd": CLAVE,
    "node_modules/a/index.js": CLAVE, "id_rsa": CLAVE, "clave.pem": CLAVE, "AGENTS.md": CLAVE, "CLAUDE.md": CLAVE,
  };
  test("sirve la página, con su tipo, y solo en 127.0.0.1", async () => {
    const s = await servirCarpeta({ raiz: proyecto(PAGINA), puertos: [0] });
    try {
      const r = await crudo(s.puerto, "/");
      assert.equal(r.codigo, 200);
      assert.equal(r.cuerpo, "<h1>hola</h1>");
      assert.match(r.cabeceras, /Content-Type: text\/html; charset=utf-8/);
      assert.match(r.cabeceras, /X-Content-Type-Options: nosniff/);
      assert.doesNotMatch(r.cabeceras, /Access-Control/i);
      assert.equal((await crudo(s.puerto, "/css/a%20b.css?v=2")).cuerpo, "b{}");
      assert.equal((await crudo(s.puerto, "/%C3%B1and%C3%BA.txt")).cuerpo, "sí");
      assert.equal((await crudo(s.puerto, "/vacio.txt")).codigo, 200);
      assert.equal((await crudo(s.puerto, "/", { metodo: "HEAD" })).cuerpo, "");
      assert.match((await crudo(s.puerto, "/sub")).cabeceras, /301[\s\S]*Location: \/sub\//);
      assert.equal((await crudo(s.puerto, "/vacia/")).codigo, 404, "no lista carpetas");
      assert.match(s.url, /^http:\/\/127\.0\.0\.1:/);
      const ipv6 = await new Promise((r2) => { const c = net.connect(s.puerto, "::1", () => { c.destroy(); r2(true); }); c.on("error", () => r2(false)); });
      assert.equal(ipv6, false);
    } finally { await s.cerrar(); }
  });
  test("ni ocultos, ni claves, ni nada de fuera, se escriba como se escriba", async () => {
    const raiz = proyecto(PAGINA);
    writeFileSync(join(dirname(raiz), "fuera.txt"), CLAVE);
    const s = await servirCarpeta({ raiz, puertos: [0] });
    try {
      for (const ruta of ["/.env", "/.env.local", "/%2eenv", "/%2Eenv", "/.ENV", "/.sdd/estado.json", "/.SDD/estado.json", "/%2esdd/estado.json", "/.git/config", "/sub/.oculto/x.txt", "/sub/.htpasswd",
        "/node_modules/a/index.js", "/NODE_MODULES/a/index.js", "/id_rsa", "/clave.pem", "/AGENTS.md", "/agents.md", "/CLAUDE.md",
        "/../fuera.txt", "/sub/../../fuera.txt", "/%2e%2e/fuera.txt", "/%2e%2e%2ffuera.txt", "/..%2ffuera.txt", "/..%5cfuera.txt", "/..\\fuera.txt", "/%252e%252e/fuera.txt", "/%252e%252e%252ffuera.txt",
        "/%c0%ae%c0%ae/fuera.txt", "/....//fuera.txt", "/sub/..%2f.env", "/./.env", "//.env", "//fuera.txt", "/sub//index.html", "/.env%00.html", "/index.html%00", "/%", "/%zz",
        "/.env.", "/.env%20", "/.env::$DATA", "/index.html::$DATA", "/index.html.", "/index.html%20", "/SDD~1/estado.json", "/GIT~1/config", "/ENV~1", "/C:/Windows/win.ini", "/C:%5cWindows%5cwin.ini", "/%5c%5clocalhost%5cc$%5cWindows%5cwin.ini",
        "/con", "/nul", "/com1.txt", "/index.html/", "http://127.0.0.1/.env", "*"]) {
        const r = await crudo(s.puerto, ruta);
        assert.ok([400, 404].includes(r.codigo), `${ruta} → ${r.codigo}`);
        assert.ok(!r.cuerpo.includes(CLAVE), ruta);
      }
      assert.equal((await crudo(s.puerto, "/", { host: `mala.example:${s.puerto}` })).codigo, 403, "un dominio ajeno que apunte aquí no lee la página");
      assert.equal((await crudo(s.puerto, "/", { host: "127.0.0.1" })).codigo, 403);
      assert.equal((await crudo(s.puerto, "/", { host: `localhost:${s.puerto}` })).codigo, 200);
      for (const metodo of ["POST", "PUT", "DELETE", "OPTIONS"]) assert.equal((await crudo(s.puerto, "/", { metodo })).codigo, 405, metodo);
    } finally { await s.cerrar(); }
  });
  test("los enlaces no sacan de la carpeta ni llevan a lo oculto", async (t) => {
    const raiz = proyecto(PAGINA);
    const fuera = proyecto({ "x.txt": CLAVE, "index.html": CLAVE });
    symlinkSync(fuera, join(raiz, "salida"), "junction");
    symlinkSync(join(raiz, ".sdd"), join(raiz, "dentro"), "junction");
    symlinkSync(join(raiz, "css"), join(raiz, "bueno"), "junction");
    try { symlinkSync(join(fuera, "x.txt"), join(raiz, "archivo.txt"), "file"); symlinkSync(join(raiz, ".env"), join(raiz, "env.txt"), "file"); } catch { t.diagnostic("este equipo no permite enlaces a archivos: solo se probaron los de carpeta"); }
    const s = await servirCarpeta({ raiz, puertos: [0] });
    try {
      for (const r of ["/salida/x.txt", "/salida/", "/salida", "/dentro/estado.json", "/archivo.txt", "/env.txt"]) assert.equal((await crudo(s.puerto, r)).codigo, 404, r);
      assert.equal((await crudo(s.puerto, "/bueno/a%20b.css")).cuerpo, "b{}", "un enlace a algo permitido funciona");
    } finally { await s.cerrar(); }
  });
  test("si el puerto está ocupado usa el siguiente; con uno solo, falla", async () => {
    const raiz = proyecto(PAGINA);
    const a = await servirCarpeta({ raiz, puertos: [0] });
    try {
      const b = await servirCarpeta({ raiz, puertos: [a.puerto, 0] });
      assert.notEqual(b.puerto, a.puerto);
      await b.cerrar();
      await assert.rejects(servirCarpeta({ raiz, puertos: [a.puerto] }), /EADDRINUSE/);
    } finally { await a.cerrar(); }
  });
});

describe("CA-001-03: cómo sabe qué abrir", () => {
  const pkg = (/** @type {object} */ scripts, mas = {}) => JSON.stringify({ scripts, ...mas });
  const orden = (/** @type {string} */ d) => { const r = comoAbrir(d); return r.tipo === "programa" ? r.orden : r.tipo === "pagina" ? `página:${r.carpeta}` : r.tipo; };
  test("configuración, plan, package.json y página, por ese orden", () => {
    const plan = { ".sdd/estado.json": JSON.stringify({ spec_activa: "s1" }), ".sdd/especificaciones/s1/plan.md": "## 19. Cómo se abre\n\n- **Orden para arrancar:** `node plan.js`\n- **Dirección:** `http://localhost:4000`\n" };
    const base = { "index.html": "x", "package.json": pkg({ start: "node a.js" }), ...plan };
    assert.equal(orden(proyecto({ ...base, ".sdd/sdd.config.yaml": 'abrir:\n  orden: "node config.js"\n' })), "node config.js");
    const p = comoAbrir(proyecto(base));
    assert.deepEqual(p.tipo === "programa" && [p.orden, p.direccion], ["node plan.js", "http://localhost:4000/"]);
    assert.equal(orden(proyecto({ "index.html": "x", "package.json": pkg({ start: "node a.js" }) })), "npm start");
    assert.equal(orden(proyecto({ "package.json": pkg({ start: "next start", dev: "next dev", build: "next build" }) })), "npm run dev", "start necesitaría compilar antes");
    assert.equal(orden(proyecto({ "index.html": "x", "package.json": pkg({ test: "node --test" }) })), "página:");
    assert.equal(orden(proyecto({ "public/index.html": "x" })), "página:public");
    assert.equal(orden(proyecto({ "web/index.html": "x", ".sdd/sdd.config.yaml": "abrir:\n  carpeta: web\n" })), "página:web");
  });
  test("lo que no sabe lo dice, con un paso", () => {
    for (const [archivos, motivo, paso] of /** @type {const} */ ([
      [{}, /nada construido/, /fragua/],
      [{ "package.json": pkg({ test: "x" }) }, /no dice cómo se arranca/, /abrir\.orden/],
      [{ "package.json": "{" }, /package\.json no se puede leer/, /corrige/],
      [{ "manage.py": "" }, /Python/, /manage\.py runserver/],
      [{ ".sdd/sdd.config.yaml": "abrir:\n  carpeta: ../otra\n" }, /no está en el proyecto/, /abrir\.carpeta/],
      [{ ".sdd/sdd.config.yaml": "abrir:\n  orden: npm start\n  direccion: http://example.com\n" }, /no es de este equipo/, /localhost/],
    ])) {
      const r = comoAbrir(proyecto(archivos));
      assert.equal(r.tipo, "no_se");
      if (r.tipo === "no_se") { assert.match(r.motivo, motivo); assert.match(r.paso, paso); }
    }
    const sin = comoAbrir(proyecto({ "package.json": pkg({ start: "x" }, { dependencies: { a: "1" } }) }));
    assert.equal(sin.tipo === "programa" && sin.falta?.paso, "npm install");
  });
  test("el hueco de la plantilla sin rellenar no cuenta, y la plantilla se sabe leer", () => {
    const plantilla = readFileSync(join(RAIZ, "plantillas", "plan.md"), "utf8");
    assert.equal(arranqueDelPlan(plantilla), null);
    assert.deepEqual(arranqueDelPlan(plantilla.replace(/(Orden para arrancar:\*\* )`[^`]*`/, "$1`npm start`")), { orden: "npm start", direccion: null });
  });
  test("los scripts se enseñan sin caracteres que engañen en la terminal, con pre y post", () => {
    const r = comoAbrir(proyecto({ "package.json": pkg({ prestart: "node antes.js", start: "node a.js\u001b[2K\u202e" }) }));
    assert.deepEqual(r.tipo === "programa" && r.ejecuta, ["prestart: node antes.js", "start: node a.js [2K"]);
  });
  test("direcciones: solo de este equipo y sin caracteres del intérprete", () => {
    assert.equal(direccionLocal("http://0.0.0.0:3000"), "http://localhost:3000/");
    for (const mala of ["http://example.com", "http://localhost:3000/&calc", "http://localhost@example.com/", "http://localhost.example.com", "file:///c:/x", "http://localhost:99999", "http://localhost:3000/%26"]) assert.equal(direccionLocal(mala), null, mala);
    assert.deepEqual(direccionesEn(sinEscapes("  ➜  Local:   \u001b[36mhttp://localhost:\u001b[1m5173\u001b[22m/\u001b[39m")), ["http://localhost:5173/"]);
    assert.deepEqual(direccionesEn("Servidor en el puerto 8080"), ["http://localhost:8080/"]);
    assert.deepEqual(direccionesEn("conectado a http://example.com:80"), []);
    let fallo = false;
    abrirNavegador("http://localhost:3000/&calc", () => { fallo = true; });
    assert.ok(fallo);
  });
  test("cada proyecto usa siempre los mismos puertos", () => {
    const d = proyecto({});
    assert.deepEqual(puertosDe(d), puertosDe(d));
    assert.ok(puertosDe(d).every((p) => p >= 20_000 && p < 30_000));
  });
  test("una orden con operadores o de fuera del proyecto no se lanza", () => {
    const d = proyecto({});
    for (const o of ["node a.js && node b.js", "node a.js | tee x", 'node "a.js', "../fuera.sh", "no-existe-este-programa"]) assert.equal(prepararOrden(o, d).ok, false, o);
    assert.equal(prepararOrden("node a.js", d).ok, true);
    if (WINDOWS) assert.equal(prepararOrden("npm start %PATH%", d).ok, false);
  });
});

const SERVIDOR = `import http from "node:http"; import { writeFileSync } from "node:fs"; import { spawn } from "node:child_process";
const nieto = spawn(process.execPath, ["-e", "setInterval(() => {}, 1000)"], { stdio: "ignore" });
writeFileSync("pids.json", JSON.stringify([process.pid, nieto.pid]));
writeFileSync("entorno.json", JSON.stringify(process.env));
http.createServer((_, r) => r.end("vivo")).listen(PUERTO, () => console.log("AVISO"));`;
const node = (/** @type {string} */ puerto, /** @type {string} */ avisoDe) => ({ "package.json": JSON.stringify({ type: "module", scripts: { start: "node s.js" } }), "s.js": SERVIDOR.replace("PUERTO", puerto).replace("AVISO", avisoDe) });

describe("CA-001-04 a 06: un programa del proyecto", () => {
  test("sin una persona en su terminal no se ejecuta nada, aunque lo pida un agente", () => {
    const d = proyecto({ "package.json": JSON.stringify({ scripts: { start: "node s.js" } }), "s.js": 'require("fs").writeFileSync("EJECUTADO", "")' });
    for (const [env, texto] of /** @type {const} */ ([[{ CLAUDECODE: "1" }, /un agente \(claude\)/], [{}, /terminal/]])) {
      const limpio = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^(CLAUDE|FRAGUA_|FORGE_|CODEX|GEMINI|CURSOR|CI$|NODE_TEST_CONTEXT)/.test(k)));
      const r = spawnSync(process.execPath, [CLI, "abrir", "--no-navegador"], { cwd: d, encoding: "utf8", input: "s\nAAAAAA\n", timeout: 60_000, env: { ...limpio, ...env } });
      assert.equal(r.status, 1, r.stdout + r.stderr);
      assert.match(r.stdout, /Se ejecutará: {2}npm start[\s\S]*start: node s\.js/, "dice qué lanzaría");
      assert.match(r.stdout, texto);
      assert.match(r.stdout, /no se ha arrancado nada/);
    }
    assert.ok(!existsSync(join(d, "EJECUTADO")));
  });
  test("con el código equivocado, tampoco; y si la orden cambia mientras se confirma, tampoco", async () => {
    const d = proyecto(node("process.env.PORT", ""));
    const no = await oyendo(() => cmdAbrir(["--cwd", d, "--no-navegador"], { confirmar: async () => false }));
    assert.equal(no.r, 1);
    const cambia = await oyendo(() => cmdAbrir(["--cwd", d, "--no-navegador"], { confirmar: async () => { writeFileSync(join(d, "package.json"), JSON.stringify({ scripts: { start: "node otro.js" } })); return true; } }));
    assert.equal(cambia.r, 1);
    assert.match(cambia.texto(), /La orden cambió/);
    assert.ok(!existsSync(join(d, "pids.json")));
  });
  test("confirmada: espera a que conteste, abre esa dirección y al cerrar no queda ningún proceso", { timeout: 240_000 }, async () => {
    // Usa PORT; ignora PORT y anuncia la suya con colores; ignora PORT y solo dice el puerto
    const libres = /** @type {number} */ (await puertoLibre(Array.from({ length: 50 }, (_, i) => 31_000 + (process.pid % 500) + i)));
    process.env.UNA_API_KEY = CLAVE;
    try {
      for (const [p, avisoDe, espera] of /** @type {const} */ ([["process.env.PORT", "listo", null], [String(libres), `Local: http://localhost:\\u001b[1m${libres}\\u001b[22m/`, libres], [String(libres), `escucho en el puerto ${libres}`, libres]])) {
        const d = proyecto(node(p, avisoDe));
        const { cierre, cerrar } = cierreAMano();
        /** @type {string[]} */ const abiertas = [];
        const o = await oyendo(() => cmdAbrir(["--cwd", d], { cierre, confirmar: async () => true, navegador: (url) => { abiertas.push(url); fetch(url).then((r) => r.text()).then((t) => { abiertas.push(t); cerrar(); }); } }));
        assert.equal(o.r, 0, o.texto());
        assert.equal(abiertas[1], "vivo");
        assert.equal(abiertas[0], `http://localhost:${espera ?? puertosDe(d)[0]}/`);
        assert.match(o.texto(), /Ábrelo en: http/);
        const pids = JSON.parse(readFileSync(join(d, "pids.json"), "utf8"));
        assert.ok(await esperar(() => !pids.some(vivo)), "el servidor y su hijo se cierran");
        assert.ok(!readFileSync(join(d, "entorno.json"), "utf8").includes(CLAVE), "no recibe las claves de la terminal");
      }
    } finally { delete process.env.UNA_API_KEY; }
  });
  test("si termina antes, no contesta o falla, lo dice, sale con 1 y no deja nada en marcha", { timeout: 120_000 }, async () => {
    const abrir = (/** @type {string} */ d, esperaMs = 60_000) => oyendo(() => cmdAbrir(["--cwd", d, "--no-navegador"], { cierre: cierreAMano().cierre, confirmar: async () => true, esperaMs }));
    const cae = await abrir(proyecto({ "package.json": JSON.stringify({ scripts: { start: "node s.js" } }), "s.js": 'console.error("falta algo"); process.exit(3)' }));
    assert.equal(cae.r, 1);
    assert.match(cae.texto(), /falta algo[\s\S]*terminó antes de contestar \(código 3\)/);
    const mudo = proyecto({ ".sdd/sdd.config.yaml": "abrir:\n  orden: node s.js\n", "s.js": 'require("fs").writeFileSync("pid", String(process.pid)); setInterval(() => {}, 1000)' });
    const m = await abrir(mudo, 30_000);
    assert.equal(m.r, 1);
    assert.match(m.texto(), /no contestó en ninguna dirección/);
    const pid = Number(readFileSync(join(mudo, "pid"), "utf8"));
    assert.ok(await esperar(() => !vivo(pid)));
  });
  test("si la dirección declarada ya contesta, no arranca otro encima", async () => {
    const s = await servirCarpeta({ raiz: proyecto({ "index.html": "x" }), puertos: [0] });
    try {
      const d = proyecto({ ...node("1", ""), ".sdd/sdd.config.yaml": `abrir:\n  orden: npm start\n  direccion: "http://127.0.0.1:${s.puerto}"\n` });
      const o = await oyendo(() => cmdAbrir(["--cwd", d, "--no-navegador"], { confirmar: async () => { throw new Error("no debe preguntar"); } }));
      assert.equal(o.r, 1);
      assert.match(o.texto(), /Ya hay algo funcionando/);
    } finally { await s.cerrar(); }
  });
});

describe("CA-001-01: la orden real con una página", () => {
  test("da la dirección, contesta 200, no necesita terminal y se cierra", { timeout: 60_000 }, async () => {
    const d = proyecto({ "index.html": "<h1>hola</h1>", ".env": CLAVE });
    const p = spawn(process.execPath, [CLI, "abrir", "--no-navegador"], { cwd: d, stdio: ["ignore", "pipe", "pipe"] });
    let t = "";
    p.stdout.on("data", (x) => { t += x; });
    p.stderr.on("data", (x) => { t += x; });
    try {
      assert.ok(await esperar(() => /Ábrelo en: http\S+/.test(t), 30_000), t);
      const url = /Ábrelo en: (http\S+)/.exec(t)?.[1] ?? "";
      const r = await fetch(url);
      assert.equal(r.status, 200);
      assert.equal(await r.text(), "<h1>hola</h1>");
      const salida = new Promise((fin) => p.on("exit", (c) => fin(c)));
      p.kill("SIGINT");
      const codigo = await salida;
      if (!WINDOWS) assert.equal(codigo, 0, "Ctrl+C es la salida normal"); // en Windows `kill` termina el proceso sin avisarle
    } finally { p.kill("SIGKILL"); }
  });
  test("opciones: ayuda, mal escrita, puerto y carpeta que no valen", () => {
    const d = proyecto({ "index.html": "x" });
    const fragua = (/** @type {string[]} */ ...a) => spawnSync(process.execPath, [CLI, "abrir", ...a], { cwd: d, encoding: "utf8", timeout: 30_000 });
    assert.match(fragua("--help").stdout, /Uso: fragua abrir/);
    for (const a of [["--no-navegadr"], ["--port", "abc"], ["--port", "0"], ["--cwd", "no-existe"]]) assert.equal(fragua(...a).status, 1, a.join(" "));
  });
});
