// @ts-check
// Arranque de la página: navegación, vistas e indicador de conexión. Va aparte del HTML porque la política de carga
// del panel no admite programas escritos dentro de la página.
import { init as initPipeline, recargar as recargarPasos } from "/src/pipeline.js";
import { init as initTasks, recargar as recargarTareas } from "/src/tasks.js";
import { init as initVerify, recargar as recargarVerificacion } from "/src/verify.js";
import { init as initAgents   } from "/src/agents.js";
import { init as initAgentPanel } from "/src/agent-panel.js";
import                                "/src/actividad.js";
import { connected, onEstado }    from "/src/sse.js";

// ── Navegación ──────────────────────────────────────────────────────
const buttons = document.querySelectorAll("nav button");
const views   = document.querySelectorAll(".view");

buttons.forEach(btn => {
  btn.addEventListener("click", () => {
    const target = /** @type {HTMLElement} */ (btn).dataset.view;
    buttons.forEach(b => { b.classList.toggle("active", b === btn); b.setAttribute("aria-pressed", String(b === btn)); });
    views.forEach(v => v.classList.toggle("active", v.id === `view-${target}`));
  });
});

// ── Inicializar vistas ──────────────────────────────────────────────
initPipeline();
initTasks();
initVerify();
initAgents();
initAgentPanel();

// El ciclo, la aprobación y la constancia cambian sin tocar estado.json: se vuelven a preguntar
setInterval(() => { recargarPasos(); recargarTareas(); recargarVerificacion(); }, 5000);

// ── Indicador de conexión (SSE-aware) ──────────────────────────────
const dot = document.getElementById("connection-dot");

function actualizarDot(online) {
  if (!dot) return;
  dot.classList.toggle("offline", !online);
  dot.title = online ? "Conectado · SSE activo" : "Sin conexión con el servidor de Fragua";
}

// Inicializar con un ping inmediato
fetch("/estado").then(() => actualizarDot(true)).catch(() => actualizarDot(false));

// El dot refleja eventos SSE en tiempo real
onEstado(() => actualizarDot(true));

// Fallback: comprobar conectividad cada 15s si SSE no está activo
setInterval(() => {
  if (!connected()) {
    fetch("/estado").then(() => actualizarDot(true)).catch(() => actualizarDot(false));
  }
}, 15000);
