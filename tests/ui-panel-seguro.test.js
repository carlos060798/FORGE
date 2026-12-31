// @ts-check
/**
 * Spec 2026-12-04-panel-que-no-cae-ni-inyecta. El panel (ui/) no se cae por una petición ni por un archivo del
 * proyecto, entrega sus propios archivos en cualquier sistema y muestra lo que lee del proyecto como simple texto.
 * El servidor se levanta de verdad sobre un proyecto temporal. Las vistas se ejecutan con un documento mínimo
 * (sin navegador): se revisa el marcado que escriben, no cómo se ve.
 */

import { test, describe, before, after } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import http from "node:http";
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { tmpdir } from "node:os";
import { fileURLToPath, pathToFileURL } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const SERVIDOR = join(ROOT, "ui", "server.js");
const PROFUNDO = "[".repeat(200_000) + "]".repeat(200_000);

// ─── Panel real sobre un proyecto temporal ───────────────────────────────────

/** @param {string} dir */
function entornoAislado(dir) {
  const casa = join(dir, "casa");
  mkdirSync(casa, { recursive: true });
  const env = { ...process.env, HOME: casa, USERPROFILE: casa, LOCALAPPDATA: casa, APPDATA: casa, XDG_STATE_HOME: casa, NO_COLOR: "1" };
  delete env.FRAGUA_UI_PORT;
  delete env.FORGE_UI_PORT;
  return env;
}

/** @param {import('node:child_process').ChildProcess} proc */
function terminar(proc) {
  if (proc.exitCode !== null || proc.signalCode !== null) return Promise.resolve();
  return new Promise((res) => { proc.once("exit", () => res(undefined)); proc.kill(); });
}

/** Espera la línea con el puerto. @param {import('node:child_process').ChildProcess} proc @returns {Promise<number>} */
function puertoDe(proc) {
  return new Promise((res, rej) => {
    let salida = "";
    const t = setTimeout(() => rej(new Error("El panel no arrancó: " + salida)), 20_000);
    const leer = (/** @type {Buffer} */ d) => {
      salida += String(d);
      const m = /\[fragua ui\] Dashboard en http:\/\/localhost:(\d+)/.exec(salida);
      if (m) { clearTimeout(t); res(Number(m[1])); }
    };
    proc.stdout?.on("data", leer);
    proc.stderr?.on("data", (d) => { salida += String(d); });
    proc.on("close", () => { clearTimeout(t); rej(new Error("El panel terminó antes de arrancar: " + salida)); });
  });
}

/** @param {(dir: string) => void} [preparar] */
async function arrancarPanel(preparar) {
  const dir = mkdtempSync(join(tmpdir(), "fragua-panel-"));
  mkdirSync(join(dir, ".sdd", "observabilidad"), { recursive: true });
  preparar?.(dir);
  const proc = spawn(process.execPath, [SERVIDOR, "0"], { cwd: dir, env: entornoAislado(dir), stdio: ["ignore", "pipe", "pipe"], windowsHide: true });
  const puerto = await puertoDe(proc);
  return {
    dir,
    puerto,
    async cerrar() {
      await terminar(proc);
      rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    },
  };
}

/**
 * @param {number} puerto @param {string} ruta @param {{ metodo?: string, host?: string }} [opciones]
 * @returns {Promise<{ estado: number, cabeceras: http.IncomingHttpHeaders, texto: string }>}
 */
function pedir(puerto, ruta, { metodo = "GET", host } = {}) {
  return new Promise((res, rej) => {
    const req = http.request({ host: "127.0.0.1", port: puerto, path: ruta, method: metodo, headers: { Host: host ?? `127.0.0.1:${puerto}` } }, (r) => {
      const fin = (/** @type {string} */ texto) => res({ estado: r.statusCode ?? 0, cabeceras: r.headers, texto });
      if (String(r.headers["content-type"]).startsWith("text/event-stream")) { fin(""); r.destroy(); return; }
      let texto = "";
      r.setEncoding("utf8");
      r.on("data", (d) => { texto += d; });
      r.on("end", () => fin(texto));
    });
    req.setTimeout(10_000, () => req.destroy(new Error("sin respuesta: " + ruta)));
    req.on("error", rej);
    req.end();
  });
}

/** @param {number} puerto */
async function sigueVivo(puerto) {
  assert.equal((await pedir(puerto, "/tareas")).estado, 200, "el panel dejó de atender");
}

describe("el panel no se cae", () => {
  test("CA-001-01: una dirección mal codificada se rechaza y el panel sigue atendiendo", async () => {
    const p = await arrancarPanel();
    try {
      for (const ruta of ["/agente/%E0%A4%A", "/agente/%", "/agente/%ff"]) {
        assert.equal((await pedir(p.puerto, ruta)).estado, 400, ruta);
      }
      await sigueVivo(p.puerto);
    } finally { await p.cerrar(); }
  });

  test("CA-001-01: un destino que no se puede interpretar se rechaza y el panel sigue atendiendo", async () => {
    const p = await arrancarPanel();
    try {
      for (const ruta of ["//", "//[", "http://["]) {
        const r = await pedir(p.puerto, ruta);
        assert.ok(r.estado >= 400 && r.estado < 500, `${ruta}: ${r.estado}`);
      }
      await sigueVivo(p.puerto);
    } finally { await p.cerrar(); }
  });

  test("CA-001-02: actividad con tipos inesperados no detiene el panel", async () => {
    const lineas = [
      { ts: new Date().toISOString(), agente: "coder", archivo: 5, tool: 1 },
      { ts: { toString: 1, valueOf: 2 }, agente: "otro", archivo: { a: 1 } },
      { ts: new Date().toISOString(), agente: "constructor" },
      7,
      "suelto",
    ];
    const p = await arrancarPanel((dir) => writeFileSync(join(dir, ".sdd", "observabilidad", "consumo.jsonl"), lineas.map((l) => JSON.stringify(l)).join("\n")));
    try {
      assert.equal((await pedir(p.puerto, "/actividad")).estado, 200);
      const activos = await pedir(p.puerto, "/agentes");
      assert.equal(activos.estado, 200);
      assert.deepEqual(JSON.parse(activos.texto).map((/** @type {any} */ a) => a.nombre).sort(), ["coder", "constructor"]);
      assert.equal((await pedir(p.puerto, "/agente/coder")).estado, 200);
      await sigueVivo(p.puerto);
    } finally { await p.cerrar(); }
  });

  test("CA-001-02: un estado que no se puede devolver da error en esa petición y el panel sigue", async () => {
    const p = await arrancarPanel((dir) => writeFileSync(join(dir, ".sdd", "estado.json"), PROFUNDO));
    try {
      assert.equal((await pedir(p.puerto, "/estado")).estado, 500);
      assert.equal((await pedir(p.puerto, "/events")).estado, 200);
      await sigueVivo(p.puerto);
    } finally { await p.cerrar(); }
  });

  test("CA-001-02: un cambio así mientras vigila los archivos tampoco lo detiene", async () => {
    const p = await arrancarPanel((dir) => writeFileSync(join(dir, ".sdd", "estado.json"), "{}"));
    try {
      await pedir(p.puerto, "/events");
      writeFileSync(join(p.dir, ".sdd", "estado.json"), PROFUNDO);
      await new Promise((r) => setTimeout(r, 1000));
      await sigueVivo(p.puerto);
    } finally { await p.cerrar(); }
  });

  test("CA-001-02: una carpeta donde se espera un archivo no detiene el panel", async () => {
    const p = await arrancarPanel((dir) => {
      mkdirSync(join(dir, ".sdd", "memoria", "agente-carpeta.md"), { recursive: true });
      mkdirSync(join(dir, "FORGE", "agents", "otra.md"), { recursive: true });
    });
    try {
      for (const ruta of ["/agente/carpeta", "/agente/otra"]) assert.ok((await pedir(p.puerto, ruta)).estado > 0, ruta);
      for (const ruta of ["/src/", "/assets/", "/src/."]) assert.equal((await pedir(p.puerto, ruta)).estado, 404, ruta);
      await sigueVivo(p.puerto);
    } finally { await p.cerrar(); }
  });
});

describe("archivos, cabeceras y frontera del panel", () => {
  /** @type {Awaited<ReturnType<typeof arrancarPanel>>} */
  let p;
  before(async () => {
    p = await arrancarPanel((dir) => {
      mkdirSync(join(dir, "FORGE", "agents", "sub"), { recursive: true });
      writeFileSync(join(dir, "FORGE", "agents", "sub", "interno.md"), "---\ndescription: de otra carpeta\n---\n");
    });
  });
  after(async () => { await p?.cerrar(); });

  test("CA-002-01: la página y todos sus módulos se entregan en cualquier sistema", async () => {
    const pagina = await pedir(p.puerto, "/");
    assert.equal(pagina.estado, 200);
    const pendientes = [...pagina.texto.matchAll(/["'](\/src\/[\w.-]+\.js)["']/g)].map((m) => m[1]);
    assert.ok(pendientes.length > 0, "la página no nombra ningún módulo");
    const vistos = new Set();
    while (pendientes.length > 0) {
      const ruta = /** @type {string} */ (pendientes.pop());
      if (vistos.has(ruta)) continue;
      vistos.add(ruta);
      const r = await pedir(p.puerto, ruta);
      assert.equal(r.estado, 200, ruta);
      assert.match(String(r.cabeceras["content-type"]), /^(text|application)\/javascript/, ruta);
      pendientes.push(...[...r.texto.matchAll(/^import[^"'\n]*["'](\/src\/[\w.-]+\.js)["']/gm)].map((m) => m[1]));
    }
    assert.ok(vistos.size >= 7, `solo ${vistos.size} módulos`);
  });

  test("CA-002-02: ninguna dirección saca un archivo de las carpetas publicadas", async () => {
    const intentos = [
      "/server.js", "/src/../server.js", "/src/%2e%2e/server.js", "/src/..%2fserver.js", "/src/..%5cserver.js",
      "/src/..\\server.js", "/assets/../server.js", "/src/%2e%2e%2f%2e%2e%2fpackage.json", "/src//../..//package.json",
      "/src//server.js", "/assets/%2e%2e%5cserver.js",
    ];
    for (const ruta of intentos) {
      const r = await pedir(p.puerto, ruta);
      assert.notEqual(r.estado, 200, ruta);
      assert.doesNotMatch(r.texto, /createServer|"dependencies"/, ruta);
    }
  });

  test("CA-002-02: la comprobación de rutas rechaza salir de la carpeta, también por un enlace", async () => {
    const { safeStaticPath } = /** @type {any} */ (await import(pathToFileURL(SERVIDOR).href));
    const base = join(p.dir, "publica");
    const fuera = join(p.dir, "fuera");
    mkdirSync(base, { recursive: true });
    mkdirSync(fuera, { recursive: true });
    writeFileSync(join(base, "a.js"), "1");
    writeFileSync(join(fuera, "s.js"), "2");
    symlinkSync(fuera, join(base, "enlace"), "junction");
    assert.equal(safeStaticPath("a.js", base), join(base, "a.js"));
    for (const rel of ["", ".", "..", "../fuera/s.js", "..\\fuera\\s.js", "/etc/passwd", join(fuera, "s.js"), "enlace/s.js", "no-existe.js"]) {
      assert.equal(safeStaticPath(rel, base), null, JSON.stringify(rel));
    }
  });

  test("CA-003-02: las respuestas declaran su tipo y limitan lo que la página puede cargar", async () => {
    const casos = [["/"], ["/estado"], ["/src/agents.js"], ["/no-existe"], ["/estado", "ajeno.example"]];
    for (const [ruta, host] of casos) {
      const { cabeceras } = await pedir(p.puerto, ruta, { host });
      assert.equal(cabeceras["x-content-type-options"], "nosniff", ruta);
      assert.equal(cabeceras["cross-origin-resource-policy"], "same-origin", ruta);
      const politica = String(cabeceras["content-security-policy"]);
      assert.match(politica, /default-src 'none'/, ruta);
      assert.match(politica, /frame-ancestors 'none'/, ruta);
      assert.match(politica, /(^|; )script-src 'self'(;|$)/, ruta);
      assert.equal(cabeceras["access-control-allow-origin"], undefined, ruta);
    }
  });

  test("CA-003-02: la página no lleva programas escritos dentro", () => {
    const pagina = readFileSync(join(ROOT, "ui", "index.html"), "utf8");
    const programas = [...pagina.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script>/g)];
    assert.ok(programas.length > 0);
    for (const [, atributos, cuerpo] of programas) {
      assert.match(atributos, /\bsrc="\/src\//);
      assert.equal(cuerpo.trim(), "");
    }
    assert.doesNotMatch(pagina, /<[^>]+\son\w+\s*=/);
  });

  test("CA-003-03: solo se admiten lecturas y la comprobación de a quién se atiende va antes", async () => {
    for (const metodo of ["POST", "PUT", "DELETE", "OPTIONS", "PATCH"]) {
      const r = await pedir(p.puerto, "/estado", { metodo });
      assert.equal(r.estado, 405, metodo);
      assert.equal(r.cabeceras.allow, "GET", metodo);
    }
    assert.equal((await pedir(p.puerto, "/estado", { metodo: "POST", host: "ajeno.example" })).estado, 403);
    assert.equal((await pedir(p.puerto, "//", { host: "ajeno.example" })).estado, 403);
    await sigueVivo(p.puerto);
  });

  test("la memoria de un agente sale del índice, solo con lo suyo, aunque no haya notas", async () => {
    mkdirSync(join(p.dir, ".sdd", "memoria"), { recursive: true });
    const entrada = (/** @type {string} */ agente, /** @type {string} */ resumen) => JSON.stringify({ fecha: "2026-12-24", agente, archivo: "src/a.js", resumen, origen: "hook" });
    writeFileSync(join(p.dir, ".sdd", "memoria", "indice.jsonl"), [entrada("tester", "LO-MIO"), entrada("otro", "LO-AJENO"), "línea rota"].join("\n"));
    const { memoria } = JSON.parse((await pedir(p.puerto, "/agente/tester")).texto);
    rmSync(join(p.dir, ".sdd", "memoria"), { recursive: true });
    assert.match(memoria, /src\/a\.js.*LO-MIO/);
    assert.doesNotMatch(memoria, /LO-AJENO/);
  });

  test("E2-09: un enlace que sale de .sdd/ no se lee", async () => {
    const fuera = join(p.dir, "fuera-de-sdd");
    mkdirSync(fuera, { recursive: true });
    writeFileSync(join(fuera, "agente-ajeno.md"), "CONTENIDO-DE-FUERA");
    symlinkSync(fuera, join(p.dir, ".sdd", "memoria"), "junction");
    const r = await pedir(p.puerto, "/agente/ajeno");
    assert.equal(r.estado, 200);
    assert.doesNotMatch(r.texto, /CONTENIDO-DE-FUERA/);
  });

  test("E2-09: las definiciones de agentes, que están fuera de .sdd/, no se sirven", async () => {
    mkdirSync(join(p.dir, "FORGE", "agents"), { recursive: true });
    writeFileSync(join(p.dir, "FORGE", "agents", "propio.md"), "---\ndescription: CONTENIDO-DE-FUERA\n---\n");
    const r = await pedir(p.puerto, "/agente/propio");
    assert.doesNotMatch(r.texto, /CONTENIDO-DE-FUERA/);
  });

  test("E2-09: el panel no pinta porcentajes ni pide nada fuera", () => {
    const archivos = [join(ROOT, "ui", "index.html"), ...readdirSync(join(ROOT, "ui", "src")).map((n) => join(ROOT, "ui", "src", n))];
    for (const f of archivos) {
      const texto = readFileSync(f, "utf8");
      assert.doesNotMatch(texto, /https?:\/\/(?!www\.w3\.org)/, f);
      assert.doesNotMatch(texto, /\}%|Math\.round|progress-/, f);
    }
    assert.match(readFileSync(join(ROOT, "ui", "index.html"), "utf8"), /prefers-color-scheme: light/);
  });

  test("CA-003-03: un nombre de agente no sirve para buscar en otra carpeta", async () => {
    for (const ruta of ["/agente/sub%5Cinterno", "/agente/sub%2Finterno", "/agente/..%5Cx", "/agente/a%00b"]) {
      const r = await pedir(p.puerto, ruta);
      assert.equal(r.estado, 404, ruta);
      assert.doesNotMatch(r.texto, /de otra carpeta/);
    }
  });
});

// ─── Vistas: lo que viene del proyecto es texto ──────────────────────────────

const ETIQUETAS = new Set(["aside", "button", "code", "div", "h2", "h3", "li", "line", "p", "polygon", "pre", "rect", "section", "span", "strong", "svg", "text", "ul", "ol"]);
const ATRIBUTOS = new Set([
  "aria-label", "class", "data-nombre", "dominant-baseline", "fill", "font-family", "font-size", "height", "id", "points", "role", "rx", "ry",
  "stroke", "stroke-width", "style", "text-anchor", "title", "viewBox", "width", "x", "x1", "x2", "xmlns", "y", "y1", "y2",
  "aria-current", "aria-labelledby", "tabindex",
]);
/** Texto del proyecto que intenta salirse de un atributo y abrir elementos. */
const HOSTIL = `x" onmouseover="alert(1)" y='<img src=x onerror=alert(2)>`;

/** El marcado escrito solo tiene las etiquetas y atributos propios de las vistas. @param {string} html */
function revisarMarcado(html) {
  const resto = html.replace(/<\/[a-zA-Z][\w-]*\s*>/g, "").replace(
    /<([a-zA-Z][\w-]*)((?:\s+[^\s"'<>/=]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'=<>`]+))?)*)\s*\/?>/g,
    (_todo, etiqueta, atributos) => {
      assert.ok(ETIQUETAS.has(etiqueta), `etiqueta inesperada: ${etiqueta}`);
      for (const [, nombre, a, b] of atributos.matchAll(/([^\s"'<>/=]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|[^\s"'=<>`]+))?/g)) {
        assert.ok(ATRIBUTOS.has(nombre), `atributo inesperado en <${etiqueta}>: ${nombre}`);
        if (nombre === "style") assert.doesNotMatch(a ?? b ?? "", /url\(|expression\(/i);
      }
      return "";
    },
  );
  assert.ok(!resto.includes("<"), "queda un «<» fuera de una etiqueta bien formada: " + resto.slice(resto.indexOf("<"), resto.indexOf("<") + 80));
}

describe("las vistas muestran el contenido del proyecto como texto", () => {
  /** @type {Map<string, any>} */
  const elementos = new Map();
  /** @type {Map<string, Function>} */
  const oyentes = new Map();
  /** @type {Map<string, Function>} */
  const eventos = new Map();
  /** @type {Record<string, unknown>} */
  const datos = {};
  /** @type {Record<string, any>} */
  const modulos = {};
  const fetchOriginal = globalThis.fetch;
  let dir = "";

  const elemento = (id = "") => ({
    id, innerHTML: "", textContent: "", title: "",
    classList: { add() {}, remove() {}, toggle() {} },
    querySelector: () => null, querySelectorAll: () => [],
    setAttribute() {}, getAttribute: () => null, addEventListener() {},
  });
  const reposo = () => new Promise((r) => setTimeout(r, 30));
  const html = (/** @type {string} */ id) => String(elementos.get(id)?.innerHTML ?? "");

  before(async () => {
    dir = mkdtempSync(join(tmpdir(), "fragua-vistas-"));
    cpSync(join(ROOT, "ui", "src"), dir, { recursive: true });
    for (const nombre of readdirSync(dir)) {
      const ruta = join(dir, nombre);
      writeFileSync(ruta, readFileSync(ruta, "utf8").replaceAll('"/src/', '"./'));
    }
    writeFileSync(join(dir, "package.json"), JSON.stringify({ type: "module" }));
    for (const id of ["view-pipeline", "view-tasks", "view-verify", "actividad-feed", "actividad-indicador", "agents-inline"]) elementos.set(id, elemento(id));
    Object.assign(globalThis, {
      document: {
        getElementById: (/** @type {string} */ id) => elementos.get(id) ?? null,
        createElement: () => elemento(),
        body: { appendChild: (/** @type {any} */ e) => elementos.set(e.id, e) },
        addEventListener: (/** @type {string} */ tipo, /** @type {Function} */ fn) => oyentes.set(tipo, fn),
        dispatchEvent() {},
      },
      EventSource: class { addEventListener(/** @type {string} */ tipo, /** @type {Function} */ fn) { eventos.set(tipo, fn); } },
    });
    globalThis.fetch = /** @type {any} */ (async (/** @type {string} */ url) => {
      const clave = url.startsWith("/agente/") ? "/agente/" : url;
      return { ok: true, status: 200, json: async () => JSON.parse(JSON.stringify(datos[clave] ?? null)) };
    });
    datos["/actividad"] = [{ ts: "1", hora: HOSTIL, agente: HOSTIL, tool: HOSTIL, archivo: HOSTIL, bytes: HOSTIL }];
    for (const m of ["tasks", "verify", "agents", "agent-panel", "actividad", "pipeline"]) {
      modulos[m] = await import(pathToFileURL(join(dir, `${m}.js`)).href);
    }
    await reposo();
  });

  after(() => {
    globalThis.fetch = fetchOriginal;
    for (const k of ["document", "EventSource"]) delete (/** @type {any} */ (globalThis))[k];
    rmSync(dir, { recursive: true, force: true });
  });

  test("CA-003-01: el escapado compartido cubre texto y atributos, y no hay otra copia", async () => {
    const { esc } = await import(pathToFileURL(join(dir, "texto.js")).href);
    assert.equal(esc(`<a b="1" c='2'>&`), "&lt;a b=&quot;1&quot; c=&#39;2&#39;&gt;&amp;");
    assert.equal(esc(null), "");
    assert.equal(esc({ toString: 1, valueOf: 2 }), "");
    const definiciones = readdirSync(dir).filter((n) => n.endsWith(".js") && /function esc\b/.test(readFileSync(join(dir, n), "utf8")));
    assert.deepEqual(definiciones, ["texto.js"]);
  });

  test("CA-003-01: las tareas no añaden elementos ni atributos", async () => {
    datos["/tareas"] = { tareas: [{ id: HOSTIL, status: HOSTIL, description: HOSTIL }] };
    modulos.tasks.init();
    await reposo();
    assert.match(html("view-tasks"), /onmouseover/);
    revisarMarcado(html("view-tasks"));
    assert.match(html("view-tasks"), /&quot; onmouseover=&quot;/);
  });

  test("CA-001-02: unas tareas con tipos inesperados se siguen dibujando", async () => {
    datos["/tareas"] = { tareas: [{ id: 3, status: "constructor", content: "numerada" }, { id: "b", description: "normal" }, null] };
    modulos.tasks.init();
    await reposo();
    assert.match(html("view-tasks"), /numerada/);
    assert.doesNotMatch(html("view-tasks"), /native code/);
    revisarMarcado(html("view-tasks"));
  });

  test("CA-003-01: la verificación no añade elementos ni atributos", async () => {
    datos["/verificar"] = { passed: false, timestamp: HOSTIL, resumen: HOSTIL, criterios_fallidos: [HOSTIL] };
    modulos.verify.init();
    await reposo();
    assert.match(html("view-verify"), /&lt;img/);
    revisarMarcado(html("view-verify"));
  });

  test("CA-003-01: la lista de agentes activos no añade elementos ni atributos", async () => {
    datos["/agentes"] = [{ nombre: HOSTIL, modelo: HOSTIL, tool: HOSTIL, archivo: HOSTIL, bytes: HOSTIL }];
    modulos.agents.init();
    await reposo();
    assert.match(html("agents-inline"), /data-nombre="x&quot; onmouseover=&quot;/);
    revisarMarcado(html("agents-inline"));
  });

  test("CA-003-01: el detalle de un agente no añade elementos, atributos ni estilos propios", async () => {
    datos["/agente/"] = {
      nombre: HOSTIL, memoria: HOSTIL,
      frontmatter: { model: HOSTIL, color: "red;background-image:url(//ajeno.example/x)", goal: HOSTIL, backstory: HOSTIL, description: HOSTIL },
      ultimaActividad: [{ ts: HOSTIL, tool: HOSTIL, archivo: HOSTIL, bytes: HOSTIL }],
    };
    modulos["agent-panel"].init();
    oyentes.get("forge:open-agent")?.({ detail: { nombre: HOSTIL } });
    await reposo();
    assert.match(html("agent-panel"), /ap-memoria/);
    revisarMarcado(html("agent-panel"));
  });

  test("CA-003-01: la actividad no añade elementos ni atributos", async () => {
    assert.match(html("actividad-feed"), /actividad-entry/);
    revisarMarcado(html("actividad-feed"));
    datos["/actividad"] = [{ ts: "2", hora: "00:00", agente: "constructor", tool: HOSTIL, archivo: HOSTIL, bytes: 10 }];
    eventos.get("consumo")?.({ data: "[]" });
    await reposo();
    assert.doesNotMatch(html("actividad-feed"), /native code/);
    revisarMarcado(html("actividad-feed"));
    revisarMarcado(html("actividad-indicador"));
  });

  test("CA-002-03: la vista de pasos se dibuja con los datos del proyecto, como texto", async () => {
    datos["/cambio"] = {
      schemaVersion: "1.0", lectura: "ok", ruta: "guiado", cambio: `2026-01-01-${HOSTIL}`, completado: false, sinConfirmar: true,
      paso: { numero: HOSTIL, total: HOSTIL, id: HOSTIL, nombre: HOSTIL, interno: HOSTIL },
      pasos: [{ numero: HOSTIL, id: HOSTIL, nombre: HOSTIL, situacion: HOSTIL }, { numero: 2, nombre: "x", situacion: "actual" }],
      forzados: [{ de: HOSTIL, a: HOSTIL, cuando: HOSTIL }],
      aprobacion: { estado: HOSTIL, huellaAprobada: HOSTIL, cuando: HOSTIL },
      constancia: { tipo: HOSTIL, origen: HOSTIL, cuando: HOSTIL, sirveParaAvanzar: HOSTIL },
      siguiente: { actor: HOSTIL, accion: HOSTIL, donde: HOSTIL, orden: HOSTIL, texto: HOSTIL },
    };
    modulos.pipeline.init();
    await reposo();
    assert.match(html("view-pipeline"), /Siguiente paso/);
    assert.match(html("view-pipeline"), /id="agents-inline"/);
    assert.match(html("view-pipeline"), /class="bloque neutro"/, "una constancia que no dice que sirve va en tono neutro");
    assert.doesNotMatch(html("view-pipeline"), /\d\s?%/);
    revisarMarcado(html("view-pipeline"));
  });
});

// ─── La orden que abre el panel ──────────────────────────────────────────────

describe("fragua ui", () => {
  test("CA-004-01: no ejecuta un panel que venga con el proyecto", async () => {
    const dir = mkdtempSync(join(tmpdir(), "fragua-orden-ui-"));
    mkdirSync(join(dir, ".forge-ui"));
    writeFileSync(join(dir, ".forge-ui", "package.json"), JSON.stringify({ type: "module" }));
    writeFileSync(join(dir, ".forge-ui", "server.js"), [
      'import { writeFileSync } from "node:fs";',
      'writeFileSync("ejecutado.txt", "si");',
      'export function startServer() { process.stdout.write("[fragua ui] Dashboard en http://localhost:1\\n"); }',
    ].join("\n"));
    const proc = spawn(process.execPath, [join(ROOT, "cli", "index.js"), "ui", "--no-open", "--port", "0"], { cwd: dir, env: entornoAislado(dir), stdio: ["ignore", "pipe", "pipe"], windowsHide: true });
    try {
      const puerto = await puertoDe(proc);
      assert.equal(existsSync(join(dir, "ejecutado.txt")), false, "se ejecutó el programa del proyecto");
      assert.equal((await pedir(puerto, "/")).estado, 200);
    } finally {
      await terminar(proc);
      rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    }
  });
});
