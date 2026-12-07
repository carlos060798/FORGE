// @ts-check
import { onConsumo, onEstado } from "/src/sse.js";
import { aTexto, esc, formatBytes, objetos } from "/src/texto.js";

// Módulo de agentes activos — se embebe dentro del nodo activo del grafo.
// Pollea /agentes c/3s y actualiza el slot #agents-inline en pipeline.

const MODELO_BADGE = {
  opus:   { label: "Opus",   color: "#a78bfa" },
  sonnet: { label: "Sonnet", color: "#6ea8fe" },
  haiku:  { label: "Haiku",  color: "#4ade80" },
};

function modeloBadge(modelo) {
  const m = aTexto(modelo).toLowerCase();
  const found = Object.entries(MODELO_BADGE).find(([k]) => m.includes(k));
  if (!found) return `<span class="agent-model">${esc(modelo)}</span>`;
  const [, { label, color }] = found;
  return `<span class="agent-model" style="color:${color}">${label}</span>`;
}

function renderAgentes(slot, datos) {
  const agentes = objetos(datos);
  if (agentes.length === 0) {
    slot.innerHTML = `<p class="agents-empty">Sin agentes activos en los últimos 60s</p>`;
    return;
  }
  slot.innerHTML = agentes.map(a => `
    <div class="agent-row" data-nombre="${esc(a.nombre)}" title="Ver detalle">
      <span class="agent-dot"></span>
      <span class="agent-name">${esc(a.nombre)}</span>
      ${modeloBadge(a.modelo)}
      <span class="agent-tool">${esc(a.tool)}</span>
      <span class="agent-archivo">${esc(a.archivo)}</span>
      <span class="agent-bytes">${formatBytes(a.bytes)}</span>
    </div>`).join("");

  // Emitir evento de click para que agent-panel.js lo escuche
  slot.querySelectorAll(".agent-row").forEach(row => {
    row.addEventListener("click", () => {
      const nombre = row.getAttribute("data-nombre");
      if (nombre) document.dispatchEvent(new CustomEvent("forge:open-agent", { detail: { nombre } }));
    });
  });
}

// -- SSE + Carga inicial

let lastHash = "";

function recargarAgentes() {
  fetch("/agentes")
    .then(r => r.json())
    .then(data => {
      const slot = document.getElementById("agents-inline");
      if (!slot) return;
      const hash = JSON.stringify(data);
      // La vista del flujo vuelve a crear el hueco al redibujarse: si está vacío se rellena aunque nada haya cambiado
      if (hash !== lastHash || !slot.innerHTML) { lastHash = hash; renderAgentes(slot, data); }
    })
    .catch(() => {});
}

export function init() {
  recargarAgentes();
  onConsumo(recargarAgentes);
  onEstado(recargarAgentes);
}
