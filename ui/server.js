#!/usr/bin/env node
// @ts-check
/**
 * Fragua UI — servidor local del dashboard (zero-deps, solo loopback).
 *
 * Endpoints:
 *   GET /estado       → .sdd/estado.json
 *   GET /tareas       → las tareas de la sesión actual del ciclo; sin ciclo, .sdd/estado-tareas.json (o vacío)
 *   GET /verificar    → en qué quedó esa sesión; sin ciclo, .sdd/verificacion.json (o vacío)
 *   GET /consumo      → últimas 50 líneas de .sdd/observabilidad/consumo.jsonl
 *   GET /eventlog     → últimas 50 entradas de .sdd/events.jsonl (EventLog del engine)
 *   GET /actividad    → últimas 50 entradas de consumo.jsonl en formato legible
 *   GET /agentes      → agentes activos en los últimos 60s (de consumo.jsonl)
 *   GET /agente/:n    → frontmatter + memoria + actividad reciente del agente n
 *   GET /             → sirve ui/index.html
 *   GET /src/*        → sirve los módulos de ui/src/
 *
 * Seguridad:
 *   - Solo escucha en 127.0.0.1 (loopback)
 *   - Valida la cabecera Host y rechaza peticiones con otro Origin; no abre CORS; solo admite GET
 *   - Un estático solo sale de su carpeta publicada, también si hay un enlace de por medio
 *   - Toda respuesta lleva política de carga propia y no deja adivinar el tipo
 *   - Ni una petición ni un archivo del proyecto detienen el servidor
 *   - Se cierra automáticamente tras 30 minutos sin peticiones
 */

import { createServer } from "node:http";
import { existsSync, readFileSync, realpathSync, statSync, watch } from "node:fs";
import { isAbsolute, join, relative, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { leerVariable } from "../core/entorno.js";
import { leerCiclo, verificacionDelCiclo } from "./motor.js";

const __dirname = fileURLToPath(new URL(".", import.meta.url));
const UI_DIR    = __dirname;           // directorio ui/
const SDD_DIR   = join(process.cwd(), ".sdd");

const IDLE_TIMEOUT_MS = 30 * 60 * 1000; // 30 minutos
let   idleTimer;

// ─── SSE — clientes suscritos ─────────────────────────────────────────────────
const sseClients = new Set();

/** Un fallo se anota y el panel sigue. */
function avisar(que, err) {
  process.stderr.write(`[fragua ui] ${que}: ${String(err?.message ?? err).slice(0, 200)}\n`);
}

/** Mensaje SSE, o null si el dato no se puede volver a escribir. */
function mensajeSse(event, data) {
  try { return `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`; }
  catch (err) { avisar(`no se puede enviar «${event}»`, err); return null; }
}

function sseEmit(event, data) {
  const payload = mensajeSse(event, data);
  if (payload === null) return;
  for (const res of sseClients) {
    try { res.write(payload); } catch { sseClients.delete(res); }
  }
}

function iniciarWatchers() {
  const archivosVigilados = [
    { ruta: join(SDD_DIR, "estado.json"),                      tipo: "estado"   },
    { ruta: join(SDD_DIR, "observabilidad", "consumo.jsonl"),  tipo: "consumo"  },
    { ruta: join(SDD_DIR, "events.jsonl"),                     tipo: "eventlog" },
  ];
  for (const { ruta, tipo } of archivosVigilados) {
    try {
      const vigia = watch(ruta, { persistent: false }, (_evt) => {
        try {
          const datos = tipo === "estado"
            ? (readJson(ruta) ?? {})
            : readLastJsonlLines(ruta, tipo === "eventlog" ? 20 : 1);
          sseEmit(tipo, datos);
        } catch (err) { avisar(`no se pudo releer «${tipo}»`, err); }
      });
      // Sin quien lo escuche, un error del vigilante (archivo sustituido o borrado) cerraría el proceso
      vigia.on("error", (err) => avisar(`se dejó de vigilar «${tipo}»`, err));
    } catch { /* archivo no existe aún — se ignora */ }
  }
}

function resetIdle(server) {
  clearTimeout(idleTimer);
  idleTimer = setTimeout(() => {
    process.stderr.write("[fragua ui] Sin actividad por 30 min — cerrando servidor.\n");
    server.close(() => process.exit(0));
  }, IDLE_TIMEOUT_MS);
}

// ─── Validación de path traversal ────────────────────────────────────────────

/** ¿`ruta` está dentro de `base`, sin ser la propia carpeta? Vale con cualquier separador. */
function estaDentro(base, ruta) {
  const r = relative(base, ruta);
  return r !== "" && r !== ".." && !r.startsWith(".." + sep) && !isAbsolute(r);
}

/**
 * Archivo publicado, o null. `rel` es lo que sigue a la carpeta en la dirección. La comprobación se repite sobre
 * las rutas reales para que un enlace dentro de la carpeta no saque nada de fuera.
 * @param {string} rel @param {string} baseDir @returns {string | null}
 */
export function safeStaticPath(rel, baseDir) {
  const base = resolve(baseDir);
  const abs  = resolve(base, rel);
  if (!estaDentro(base, abs)) return null;
  try { return estaDentro(realpathSync(base), realpathSync(abs)) ? abs : null; }
  catch { return null; }
}

// ─── Lectores de datos SDD ────────────────────────────────────────────────────

function readJson(filePath) {
  if (!existsSync(filePath)) return null;
  try { return JSON.parse(readFileSync(filePath, "utf8")); }
  catch { return null; }
}

function readLastJsonlLines(filePath, n = 50) {
  if (!existsSync(filePath)) return [];
  try {
    const lines = readFileSync(filePath, "utf8").trim().split("\n").filter(Boolean);
    return lines.slice(-n).map(l => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
  } catch { return []; }
}

function leerTexto(filePath) {
  try { return readFileSync(filePath, "utf8"); }
  catch { return null; }
}

/** Entradas del registro de consumo que son objetos: el archivo es del proyecto y puede traer cualquier cosa. */
function leerConsumo(n) {
  return readLastJsonlLines(join(SDD_DIR, "observabilidad", "consumo.jsonl"), n).filter(e => typeof e === "object");
}

/** Milisegundos de una marca de tiempo del registro; NaN si no es un texto o un número con fecha. */
function instante(ts) {
  return typeof ts === "string" || typeof ts === "number" ? new Date(ts).getTime() : NaN;
}

function nombreCorto(ruta) {
  return typeof ruta === "string" && ruta ? ruta.split(/[\\/]/).pop() : "–";
}

// ─── Respuestas HTTP ──────────────────────────────────────────────────────────

// La página solo ejecuta y carga lo que entrega este servidor. Los estilos dentro de la página hacen falta: las vistas los usan.
const CABECERAS_DEFENSIVAS = Object.freeze({
  "Content-Security-Policy": "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "no-referrer",
  "Cross-Origin-Resource-Policy": "same-origin",
  "Cross-Origin-Opener-Policy": "same-origin",
});

const TIPOS = new Map([
  ["html", "text/html; charset=utf-8"],
  ["css",  "text/css; charset=utf-8"],
  ["js",   "text/javascript; charset=utf-8"],
  ["svg",  "image/svg+xml"],
]);

function json(res, data, status = 200) {
  const body = JSON.stringify(data);
  res.writeHead(status, {
    "Content-Type":  "application/json; charset=utf-8",
    "Cache-Control": "no-store",
  });
  res.end(body);
}

function notFound(res, msg = "Not found") {
  json(res, { error: msg }, 404);
}

function staticFile(res, filePath) {
  let body;
  try {
    if (!statSync(filePath).isFile()) return false;
    body = readFileSync(filePath);
  } catch { return false; }
  res.writeHead(200, { "Content-Type": TIPOS.get(filePath.split(".").pop() ?? "") ?? "application/octet-stream" });
  res.end(body);
  return true;
}

/** La sesión del ciclo, si se puede leer: un archivo roto no deja al panel sin respuesta. */
function cicloActual() {
  try { return leerCiclo(process.cwd()); }
  catch (err) { avisar("no se pudo leer la sesión del ciclo", err); return null; }
}

// ─── Router ───────────────────────────────────────────────────────────────────

// Hosts con los que se atiende (se fijan al conocer el puerto). Vacío = nadie: más vale cerrar que abrir.
let hostsPermitidos = new Set();

/** Ruta pedida, o null si la dirección no es una ruta de este servidor o no se puede interpretar. */
function rutaPedida(crudo) {
  if (!String(crudo).startsWith("/")) return null;
  // Se antepone el origen en vez de usarlo como base: así «//algo» sigue siendo una ruta y no el nombre de otro equipo
  try { return new URL("http://localhost" + crudo).pathname; }
  catch { return null; }
}

function handleRequest(req, res) {
  for (const [nombre, valor] of Object.entries(CABECERAS_DEFENSIVAS)) res.setHeader(nombre, valor);

  // Una página ajena puede apuntar su dominio a 127.0.0.1 (reasignación de DNS) o pedir con fetch:
  // se atiende solo a quien se dirige a nosotros por loopback y no viene de otro origen.
  const host = String(req.headers.host ?? "").toLowerCase();
  if (!hostsPermitidos.has(host)) {
    json(res, { error: "Host no permitido" }, 403);
    return;
  }
  const origen = req.headers.origin;
  if (origen !== undefined && origen !== `http://${host}`) {
    json(res, { error: "Origen no permitido" }, 403);
    return;
  }

  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    json(res, { error: "Method not allowed" }, 405);
    return;
  }

  const path = rutaPedida(req.url ?? "/");
  if (path === null) {
    json(res, { error: "Dirección no válida" }, 400);
    return;
  }

  // API endpoints
  if (path === "/estado") {
    const estado = readJson(join(SDD_DIR, "estado.json"));
    json(res, estado ?? {});
    return;
  }
  if (path === "/tareas") {
    const ciclo = cicloActual();
    json(res, ciclo ? { tareas: ciclo.tareas } : readJson(join(SDD_DIR, "estado-tareas.json")) ?? { tareas: [] });
    return;
  }
  if (path === "/verificar") {
    const ciclo = cicloActual();
    json(res, ciclo ? verificacionDelCiclo(ciclo) : readJson(join(SDD_DIR, "verificacion.json")) ?? null);
    return;
  }
  if (path === "/consumo") {
    const lines = readLastJsonlLines(join(SDD_DIR, "observabilidad", "consumo.jsonl"));
    json(res, lines);
    return;
  }
  if (path === "/eventlog") {
    const lines = readLastJsonlLines(join(SDD_DIR, "events.jsonl"), 50);
    json(res, lines);
    return;
  }
  if (path === "/actividad") {
    const actividad = leerConsumo(50).map(e => {
      const t = instante(e.ts);
      return {
        ts: e.ts,
        hora: Number.isNaN(t) ? "--:--:--" : new Date(t).toLocaleTimeString("es-ES", { hour: "2-digit", minute: "2-digit", second: "2-digit" }),
        agente: e.agente || "main",
        tool: e.tool || "–",
        archivo: nombreCorto(e.archivo),
        bytes: e.bytes || 0,
        provider: e.provider ?? null,
      };
    });
    json(res, actividad);
    return;
  }
  if (path === "/agentes") {
    const now = Date.now();
    const porAgente = new Map();
    for (const e of leerConsumo(100)) {
      if (typeof e.agente !== "string" || !e.agente || !(now - instante(e.ts) < 60_000)) continue;
      const previa = porAgente.get(e.agente);
      if (!previa || instante(e.ts) > instante(previa.ts)) porAgente.set(e.agente, e);
    }
    const resultado = [...porAgente.values()].map(e => ({
      nombre: e.agente,
      tool: e.tool || "–",
      archivo: nombreCorto(e.archivo),
      bytes: e.bytes || 0,
      modelo: e.modelo || "–",
      ts: e.ts,
    }));
    json(res, resultado);
    return;
  }
  if (path.startsWith("/agente/")) {
    let nombre;
    try { nombre = decodeURIComponent(path.slice("/agente/".length)); }
    catch {
      json(res, { error: "Dirección mal codificada" }, 400);
      return;
    }
    // El nombre acaba dentro de una ruta de archivo: sin separadores, sin «..» y sin caracteres de control
    if (!nombre || nombre.includes("..") || /[\\/\u0000-\u001f]/.test(nombre)) {
      notFound(res);
      return;
    }
    // Buscar en .claude/agents/ (directorio global de Claude Code)
    const globalAgentPath = join(process.env.USERPROFILE ?? process.env.HOME ?? "", ".claude", "agents", nombre + ".md");
    const localAgentPath  = join(process.cwd(), "FORGE", "agents", nombre + ".md");
    const agentPath = existsSync(localAgentPath) ? localAgentPath : existsSync(globalAgentPath) ? globalAgentPath : null;
    let frontmatter = null;
    if (agentPath) {
      const match = leerTexto(agentPath)?.match(/^---\n([\s\S]*?)\n---/);
      if (match) {
        frontmatter = {};
        match[1].split("\n").forEach(line => {
          const [k, ...v] = line.split(":");
          if (k && v.length) frontmatter[k.trim()] = v.join(":").trim().replace(/^"|"$/g, "");
        });
      }
    }
    const memoria = leerTexto(join(SDD_DIR, "memoria", `agente-${nombre}.md`))?.split("\n").slice(0, 25).join("\n") ?? null;
    // Última actividad del agente
    const ultimaActividad = leerConsumo(100).filter(e => e.agente === nombre).slice(-5);
    json(res, { nombre, frontmatter, memoria, ultimaActividad });
    return;
  }

  // SSE — stream de eventos en tiempo real
  if (path === "/events") {
    res.writeHead(200, {
      "Content-Type":  "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache",
      "Connection":    "keep-alive",
    });
    // Enviar estado inicial inmediatamente
    const estadoActual = readJson(join(SDD_DIR, "estado.json"));
    const primero = estadoActual ? mensajeSse("estado", estadoActual) : null;
    if (primero) res.write(primero);
    // Enviar últimas 20 entradas del event log al conectar
    const eventLogEntries = readLastJsonlLines(join(SDD_DIR, "events.jsonl"), 20);
    const segundo = eventLogEntries.length ? mensajeSse("eventlog", eventLogEntries) : null;
    if (segundo) res.write(segundo);
    res.write(`: conectado\n\n`); // comentario SSE para keep-alive inicial

    sseClients.add(res);

    // Limpiar cuando el cliente desconecta
    req.on("close", () => sseClients.delete(res));
    req.on("error", () => sseClients.delete(res));
    return; // no cerrar la respuesta — SSE es long-lived
  }

  // Archivos estáticos — solo desde ui/
  if (path === "/" || path === "/index.html") {
    if (!staticFile(res, join(UI_DIR, "index.html"))) notFound(res);
    return;
  }

  // La página lleva su estilo dentro: lo único que pide aparte son sus módulos, que viajan en el paquete
  if (path.startsWith("/src/")) {
    const safe = safeStaticPath(path.slice("/src/".length), join(UI_DIR, "src"));
    if (!safe || !staticFile(res, safe)) {
      notFound(res);
    }
    return;
  }

  notFound(res);
}

// ─── Arranque ─────────────────────────────────────────────────────────────────

export function startServer(port = 3001) {
  const server = createServer((req, res) => {
    resetIdle(server);
    res.on("error", (err) => avisar("se cortó una respuesta", err));
    // Ningún fallo al atender una petición detiene el panel: esa respuesta sale con error y se sigue
    try { handleRequest(req, res); }
    catch (err) {
      avisar("no se pudo atender una petición", err);
      if (res.headersSent) res.destroy();
      else json(res, { error: "Error interno del panel" }, 500);
    }
  });

  server.listen(port, "127.0.0.1", () => {
    const addr = server.address();
    const p = typeof addr === "object" ? addr?.port : port;
    hostsPermitidos = new Set([`127.0.0.1:${p}`, `localhost:${p}`]);
    process.stdout.write(`[fragua ui] Dashboard en http://localhost:${p}\n`);
    process.stdout.write(`[fragua ui] SSE activo en http://localhost:${p}/events\n`);
    resetIdle(server);
    iniciarWatchers(); // arrancar fs.watch una vez que el servidor está listo
  });

  server.on("error", (err) => {
    if (err.code === "EADDRINUSE") {
      process.stderr.write(`[fragua ui] Puerto ${port} ocupado — prueba: fragua ui --port ${port + 1}\n`);
    } else {
      process.stderr.write(`[fragua ui] Error: ${err.message}\n`);
    }
    process.exit(1);
  });

  return server;
}

// ─── Arranque directo (node ui/server.js [port]) ─────────────────────────────

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1])) {
  const port = parseInt(leerVariable('UI_PORT') ?? process.argv[2] ?? "3001", 10);
  startServer(port);
}
