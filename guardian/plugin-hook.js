#!/usr/bin/env node
/**
 * plugin-hook.js — punto de entrada de los hooks del plugin de Claude Code (`hooks/hooks.json`)
 *
 * Spec 2026-12-02-guardian-correcciones-de-auditoria (borrador; ADR-49 en propuesta), R001. Quien instala solo el plugin tiene el
 * guardián, la memoria, el contexto y las convenciones sin `fragua init`.
 *
 *   node ${CLAUDE_PLUGIN_ROOT}/guardian/plugin-hook.js <guardian|contexto|memoria|convenciones>
 *
 * Convivencia con el registro por proyecto de `fragua init` (`.claude/settings.json`):
 *  - el GUARDIÁN del plugin NUNCA se calla: nada de lo que un proyecto escriba lo apaga. Dos guardianes no se contradicen (basta que
 *    uno bloquee); con el registro literal del proyecto presente, el del plugin solo deja de anotar el bloqueo, para no anotarlo dos veces;
 *  - los hooks POSTERIORES no son una barrera, pero duplicados cuentan dos veces el consumo y la memoria: callan si el proyecto ya
 *    registra el mismo hook de forma literal (la orden exacta de Fragua, con un filtro que cubre lo mismo, y el archivo presente);
 *  - en un proyecto sin `.sdd/` no se crea nada: ni memoria, ni consumo, ni registro de bloqueos.
 *
 * Falla cerrado como guardián: si algo no carga, sale con 2. Importa solo `node:*` de forma estática.
 */
import { appendFileSync, existsSync, lstatSync, mkdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const GUARDIAN = "guardian";

/** Cada hook: su script, el evento donde `fragua init` lo registra y los filtros de ese registro que lo cubren entero */
const HOOKS = {
  [GUARDIAN]: { script: "pre-tool-guard.js", evento: "PreToolUse", filtros: [""] },
  contexto: { script: "context-manager.js", evento: "PostToolUse", filtros: [""] },
  memoria: { script: "agent-memory.js", evento: "PostToolUse", filtros: ["", "Write|Edit"] },
  convenciones: { script: "post-write-conventions.js", evento: "PostToolUse", filtros: ["", "Write|Edit"] },
};

/** ¿Es el registro exacto con el que `fragua init` anota este hook? El del guardián, en su forma actual o en la anterior. */
async function esRegistroDeFragua(cual, h) {
  const ruta = `.claude/hooks/${HOOKS[cual].script}`;
  if (h.type !== "command" || typeof h.command !== "string") return false;
  const { clasificarRegistro, posteriorRegistrado } = await import("../core/instalacion/guardian-claude.js");
  if (cual !== GUARDIAN) return posteriorRegistrado(h) === ruta;
  const r = clasificarRegistro(h);
  return (r.tipo === "actual" || r.tipo === "anterior") && r.ruta === ruta;
}

/** ¿Registra ya el proyecto este mismo hook? Solo lee los dos archivos de ajustes del proyecto. */
async function loRegistraElProyecto(raiz, cual) {
  const { script, evento, filtros } = HOOKS[cual];
  if (!existsSync(join(raiz, ".claude", "hooks", script))) return false;
  for (const nombre of ["settings.json", "settings.local.json"]) {
    try {
      const grupos = JSON.parse(readFileSync(join(raiz, ".claude", nombre), "utf8").replace(/^﻿/, "")).hooks[evento];
      for (const g of grupos) {
        if (!filtros.includes(g.matcher ?? "")) continue;
        for (const h of g.hooks) if (await esRegistroDeFragua(cual, h)) return true;
      }
    } catch { /* sin ajustes, ilegibles o con otra forma: no hay registro que conste */ }
  }
  return false;
}

/**
 * Línea de registro cuando el plugin bloquea sin haber podido llegar al guardián. Sin cargar nada más; solo un texto fijo. Sin
 * `.sdd/` no se crea nada; no se escribe a través de una unión o un enlace. Si algo falla se omite: se bloquea igual.
 */
function anotarBloqueo(raiz) {
  try {
    const sdd = join(raiz, ".sdd");
    if (!existsSync(sdd) || lstatSync(sdd).isSymbolicLink()) return;
    const carpeta = join(sdd, "observabilidad");
    mkdirSync(carpeta, { recursive: true });
    if (lstatSync(carpeta).isSymbolicLink()) return;
    const simulacro = (process.env.FRAGUA_SIMULACRO ?? process.env.FORGE_SIMULACRO) === "1";
    const archivo = join(carpeta, simulacro ? "dlq-simulacros.jsonl" : "dlq.jsonl");
    const previo = lstatSync(archivo, { throwIfNoEntry: false });
    if (previo && (previo.isSymbolicLink() || previo.nlink > 1)) return;
    appendFileSync(archivo, JSON.stringify({ ts: new Date().toISOString(), hook: "plugin-hook", tool: "desconocida", input: null, error: "el guardián del plugin no pudo evaluar la acción", retryable: false }) + "\n");
  } catch { /* sin registro */ }
}

/** La carpeta que Claude Code dice que es el proyecto. Sin cargar nada: también se usa cuando falla todo lo demás. */
function raizDelPlugin() {
  return String(process.env.CLAUDE_PROJECT_DIR ?? "").trim() || process.cwd();
}

const cual = process.argv[2] ?? "";
try {
  if (!Object.hasOwn(HOOKS, cual)) throw new Error(`hook desconocido: "${cual}"`);
  const raiz = raizDelPlugin();
  const conSdd = existsSync(join(raiz, ".sdd"));
  const registrado = await loRegistraElProyecto(raiz, cual);
  let correr = true;
  if (cual === GUARDIAN) {
    process.argv.push("--plugin", ...(!conSdd || registrado ? ["--sin-registro"] : []));
  } else if (registrado || (!conSdd && cual !== "convenciones")) {
    correr = false;
  } else {
    process.chdir(raiz); // los hooks posteriores escriben en el `.sdd/` de la carpeta actual
  }
  if (correr) await import(pathToFileURL(join(dirname(fileURLToPath(import.meta.url)), HOOKS[cual].script)).href);
} catch (e) {
  const motivo = String(e?.message ?? e).slice(0, 200);
  if (cual === GUARDIAN || !Object.hasOwn(HOOKS, cual)) {
    anotarBloqueo(raizDelPlugin());
    process.stderr.write(`Fragua detuvo esta acción: el guardián del plugin no pudo evaluarla (${motivo}).\n`);
    process.exit(2);
  }
  process.stderr.write(`Fragua (${cual}): ${motivo}\n`);
}
