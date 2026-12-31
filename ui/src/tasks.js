// @ts-check
import { onEstado } from "/src/sse.js";
import { aTexto, esc, objetos, propio } from "/src/texto.js";

// Vista 2 — Tareas: tablero de estado. Primero lo que espera a la persona y lo que está en marcha.

const STATUS_ICON  = { done: "✅", in_progress: "🔄", pending: "⬜", failed: "❌", waiting: "⏸", unfinished: "🔄", accepted: "⚠️" };
const STATUS_LABEL = { done: "Completada", in_progress: "En progreso", pending: "Pendiente", failed: "Falló o abandonada", waiting: "Espera tu decisión", unfinished: "Sin terminar", accepted: "Aceptada por ti sin cumplir" };
const STATUS_ORDER = { waiting: 0, in_progress: 1, unfinished: 2, failed: 3, pending: 4, accepted: 5, done: 6 };

function sortTasks(tasks) {
  return [...tasks].sort((a, b) => {
    const oa = propio(STATUS_ORDER, a.status) ?? 99;
    const ob = propio(STATUS_ORDER, b.status) ?? 99;
    if (oa !== ob) return oa - ob;
    return aTexto(a.id).localeCompare(aTexto(b.id));
  });
}

function render(data) {
  const container = document.getElementById("view-tasks");
  if (!container) return;

  const tasks = objetos(data?.tareas);

  if (tasks.length === 0) {
    container.innerHTML = `
      <div class="empty-state">
        <p>El plan aún no se ha generado.</p>
        <p>Las tareas aparecerán aquí cuando el ciclo verificado (<code>fragua run</code>) empiece con ellas.</p>
      </div>`;
    return;
  }

  const sorted   = sortTasks(tasks);
  const total    = sorted.length;
  const done     = sorted.filter(t => t.status === "done").length;
  const inProg   = sorted.filter(t => t.status === "in_progress").length;

  container.innerHTML = `
    <div class="tasks-header">
      <h2>Tareas del proyecto</h2>
      <div class="tasks-stats">
        <span class="stat">${done} de ${total} completadas</span>
        ${inProg > 0 ? `<span class="stat active">${inProg} en progreso</span>` : ""}
      </div>
    </div>

    <ul class="task-list">
      ${sorted.map(task => {
        const status = aTexto(task.status ?? "pending");
        const icon   = propio(STATUS_ICON, status);
        const label  = propio(STATUS_LABEL, status) ?? status;
        const desc   = task.description ?? task.content ?? task.id ?? "Tarea sin nombre";
        // La clase solo puede ser la de un estado conocido
        return `
        <li class="task-item task-${icon ? esc(status) : "desconocido"}">
          <span class="task-icon" title="${esc(label)}">${icon ?? "⬜"}</span>
          <span class="task-id">${esc(task.id)}</span>
          <span class="task-desc">${esc(desc)}</span>
        </li>`;
      }).join("")}
    </ul>
  `;
}

// ─── SSE + Carga inicial ─────────────────────────────────────────────────────

let lastHash = "";

export function recargar() {
  fetch("/tareas")
    .then(r => r.json())
    .then(data => {
      const hash = JSON.stringify(data);
      if (hash !== lastHash) { lastHash = hash; render(data); }
    })
    .catch(() => {});
}

export function init() {
  recargar();
  // Refrescar tareas cuando cambia estado.json (via SSE o fallback polling)
  onEstado(recargar);
}
