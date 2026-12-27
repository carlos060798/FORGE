// @ts-check
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { c, aviso, error, titulo } from "./comun.js";
import { rutaDelProyecto } from "../../guardian/shared/memoria-consulta.js";

export function cmdLogs(args) {
  // Parsear --last N (default 20)
  const lastIdx = args.findIndex(a => a === "--last" || a.startsWith("--last="));
  let last = 20;
  if (lastIdx !== -1) {
    const raw = args[lastIdx].includes("=")
      ? args[lastIdx].split("=")[1]
      : args[lastIdx + 1];
    if (!/^[1-9]\d*$/.test(raw ?? "")) error(`--last necesita un número entero mayor que 0 (recibido: «${raw ?? ""}»).`);
    last = Number(raw);
  }

  const ledgerPath = join(process.cwd(), ".sdd", "observabilidad", "consumo.jsonl");
  const dirMotor = join(process.cwd(), ".sdd", "motor");

  console.log("");
  titulo("Fragua — Historial de consumo (.sdd/observabilidad/consumo.jsonl y .sdd/motor/*/gasto.jsonl)");

  /** @param {string} ruta */
  const lineasDe = (ruta) => { try { return readFileSync(ruta, "utf8").split("\n").filter(l => l.trim().length > 0); } catch { return []; } };
  const entradas = [];
  /** @type {any[]} */ const gastos = [];
  for (const linea of lineasDe(ledgerPath)) {
    try { const e = JSON.parse(linea); if (e !== null && typeof e === "object") entradas.push({ ...e, timestamp: e.timestamp ?? e.ts }); } catch { /* línea malformada */ }
  }
  // E1-11: el motor (`fragua run`) anota cada llamada en .sdd/motor/<sesión>/gasto.jsonl
  let sesiones = [];
  try { sesiones = readdirSync(dirMotor, { withFileTypes: true }).filter(e => e.isDirectory()).map(e => e.name); } catch { /* sin motor */ }
  for (const s of sesiones) {
    for (const linea of lineasDe(join(dirMotor, s, "gasto.jsonl"))) {
      try {
        const g = JSON.parse(linea);
        if (g === null || typeof g !== "object") continue;
        gastos.push(g);
        entradas.push({ timestamp: g.ts, agente: g.agente ?? `tarea ${g.taskId ?? "?"}`, tokens_input: g.inputTokens, tokens_output: g.outputTokens, costo_usd: g.usd, archivo: `motor/${s}` });
      } catch { /* línea cortada */ }
    }
  }
  entradas.sort((a, b) => String(a.timestamp ?? "").localeCompare(String(b.timestamp ?? "")));

  if (entradas.length === 0) {
    aviso(existsSync(ledgerPath) || sesiones.length > 0
      ? "Hay registros de consumo pero ninguna entrada válida."
      : "Todavía no hay consumo anotado: se anota cuando el motor o los agentes llaman a un modelo.");
    console.log("");
    return;
  }

  // Tomar las últimas N
  const muestra = entradas.slice(-last);

  // Anchos de columna fijos
  const COL = { hora: 14, agente: 20, inp: 7, out: 7, est: 7, usd: 9, archivo: 24 };
  /** Con cuatro decimales una llamada barata no parece gratis */
  const dolares = (/** @type {unknown} */ n) => `$${Number(n).toFixed(4)}`;

  function pad(s, w) { return String(s ?? "").padEnd(w).slice(0, w); }
  function padL(s, w) { return String(s ?? "").padStart(w).slice(-w); }

  const sep = "─".repeat(
    2 + COL.hora + 1 + COL.agente + 1 + COL.inp + 1 + COL.out + 1 + COL.est + 1 + COL.usd + 1 + COL.archivo
  );

  console.log(sep);
  console.log(
    "  " +
    pad("Fecha", COL.hora) + " " +
    pad("Agente", COL.agente) + " " +
    padL("In", COL.inp) + " " +
    padL("Out", COL.out) + " " +
    padL("Est", COL.est) + " " +
    padL("USD", COL.usd) + " " +
    pad("Archivo", COL.archivo)
  );
  console.log(sep);

  let totalIn = 0, totalOut = 0, totalEst = 0, totalUsd = 0;

  for (const e of muestra) {
    // MM-DD HH:MM:SS, en la hora del equipo
    const d = new Date(e.timestamp ?? NaN);
    const dos = (/** @type {number} */ n) => String(n).padStart(2, "0");
    const hora = Number.isNaN(d.getTime()) ? "" : `${dos(d.getMonth() + 1)}-${dos(d.getDate())} ${d.toTimeString().slice(0, 8)}`;

    const agente   = e.agente ?? e.agent ?? "";
    const inp      = e.tokens_input  ?? e.input_tokens  ?? 0;
    const out      = e.tokens_output ?? e.output_tokens ?? 0;
    const est      = e.tokens_est    ?? e.estimated_tokens ?? 0;
    const usd      = e.costo_usd     ?? e.cost_usd ?? null;
    const archivo  = rutaDelProyecto(process.cwd(), String(e.archivo ?? e.file ?? ""));

    totalIn  += Number(inp)  || 0;
    totalOut += Number(out)  || 0;
    totalEst += Number(est)  || 0;
    totalUsd += Number(usd)  || 0;

    const usdStr = usd != null ? dolares(usd) : "";

    console.log(
      "  " +
      pad(hora, COL.hora) + " " +
      pad(agente, COL.agente) + " " +
      padL(inp || "", COL.inp) + " " +
      padL(out || "", COL.out) + " " +
      padL(est || "", COL.est) + " " +
      padL(usdStr, COL.usd) + " " +
      pad(archivo, COL.archivo)
    );
  }

  console.log(sep);

  const totalUsdStr = totalUsd > 0 ? dolares(totalUsd) : "";
  const label = `Total (${muestra.length} entrada${muestra.length !== 1 ? "s" : ""})`;
  console.log(
    "  " +
    pad(label, COL.hora + 1 + COL.agente) + " " +
    padL(totalIn  || "", COL.inp) + " " +
    padL(totalOut || "", COL.out) + " " +
    padL(totalEst || "", COL.est) + " " +
    padL(totalUsdStr, COL.usd)
  );
  console.log(sep);

  if (entradas.length > last) {
    console.log(`  (mostrando últimas ${last} de ${entradas.length} entradas — usa --last N para ver más)`);
  }
  if (totalEst > 0) console.log("  Est: tamaño de lo escrito dividido entre 3,5; no es consumo de un modelo.");
  for (const l of resumenDeGasto(gastos)) console.log(l);
  console.log("");
}

/**
 * Gasto de todas las sesiones del motor por agente y modelo. Lo que va por suscripción no tiene importe: se cuenta aparte, nunca como 0.
 * @param {any[]} gastos  líneas de los `gasto.jsonl`
 * @returns {string[]}
 */
export function resumenDeGasto(gastos) {
  if (gastos.length === 0) return [];
  /** @type {Map<string, { usd: number, llamadas: number, sinImporte: number, sinPrecio: number }>} */
  const grupos = new Map();
  let total = 0;
  for (const g of gastos) {
    const clave = `${unaLinea(g.agente) || "sin agente anotado"} · ${unaLinea(g.modelo) || "sin modelo anotado"}`;
    const e = grupos.get(clave) ?? { usd: 0, llamadas: 0, sinImporte: 0, sinPrecio: 0 };
    const usd = Math.max(0, Number(g.usd) || 0);
    e.usd += usd; e.llamadas++; total += usd;
    if (g.usd === null) e.sinImporte++;
    // Consumo estimado cuyo precio no se pudo calcular: el motor lo anota con 0
    else if (g.estimado === true && usd === 0 && Number(g.inputTokens) + Number(g.outputTokens) > 0) e.sinPrecio++;
    grupos.set(clave, e);
  }
  return ["", "  Gasto del motor por agente y modelo (todas las sesiones):",
    ...[...grupos].sort((a, b) => b[1].usd - a[1].usd).map(([k, e]) => `    ${k}: $${e.usd.toFixed(4)} en ${e.llamadas} llamada(s)${e.sinImporte > 0 ? `, ${e.sinImporte} por suscripción sin importe` : ""}${e.sinPrecio > 0 ? `, ${e.sinPrecio} con precio desconocido` : ""}`),
    `    Total: $${total.toFixed(4)}`];
}

/** @param {unknown} v */
const unaLinea = (v) => (typeof v === "string" ? v.replace(/[\u0000-\u001f\u007f-\u009f]+/g, " ").trim().slice(0, 60) : "");
