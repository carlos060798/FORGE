// @ts-check
import { onEstado } from "/src/sse.js";
import { aTexto, esc } from "/src/texto.js";

// Vista 3 — Verificación: en qué quedaron las pruebas de la última sesión del ciclo, en lenguaje simple.

// Traduce mensajes técnicos de criterios fallidos a lenguaje humano.
function humanizeCriterio(criterio) {
  if (!criterio) return criterio;
  const s = aTexto(criterio);
  const map = [
    [/test.*fail/i,         "Una prueba automática no pasó"],
    [/assertion.*error/i,   "El resultado no coincidió con lo esperado"],
    [/timeout/i,            "La operación tardó demasiado"],
    [/coverage.*below/i,    "Falta cobertura de pruebas en alguna parte"],
    [/lint.*error/i,        "Hay un problema de formato en el código"],
    [/type.*error/i,        "Hay un problema de tipos en el código"],
    [/build.*fail/i,        "La construcción no se completó"],
    [/missing.*field/i,     "Falta información requerida"],
    [/unauthorized/i,       "No tienes permiso para realizar esta acción"],
    [/not found/i,          "No se encontró lo que se buscaba"],
  ];
  for (const [pattern, msg] of map) {
    if (pattern.test(s)) return msg;
  }
  return s; // Devuelve el original si no hay mapeo
}

function render(data) {
  const container = document.getElementById("view-verify");
  if (!container) return;

  if (!data) {
    container.innerHTML = `
      <div class="empty-state">
        <p>Aún no se ha verificado nada.</p>
        <p>Aparecerá aquí cuando el ciclo verificado ejecute las pruebas de tus tareas.</p>
      </div>`;
    return;
  }

  const pendiente = data.estado === "pendiente";
  const passed    = !pendiente && (data.passed ?? data.success ?? data.estado === "ok");
  const clase     = pendiente ? "verify-pending" : passed ? "verify-ok" : "verify-fail";
  const icono     = pendiente ? "⏸" : passed ? "✅" : "❌";
  const titular   = pendiente ? "La verificación no ha terminado" : passed ? "Las pruebas pasaron" : "Hay algo que no funcionó bien";
  const timestamp = data.timestamp ?? data.ts ?? data.ultima_actualizacion;
  const fallidos  = data.criterios_fallidos ?? data.failures ?? data.errores;
  const criterios = Array.isArray(fallidos) ? fallidos : [];
  const resumen   = data.resumen ?? data.summary ?? "";

  container.innerHTML = `
    <div class="verify-result ${clase}">
      <div class="verify-badge">
        ${icono}
        <span>${titular}</span>
      </div>

      ${timestamp ? `<p class="verify-date">Verificado: ${esc(formatDate(timestamp))}</p>` : ""}

      ${resumen ? `<p class="verify-summary">${esc(resumen)}</p>` : ""}

      ${!passed && !pendiente && criterios.length > 0 ? `
      <div class="verify-failures">
        <h3>Qué no funcionó:</h3>
        <ul>
          ${criterios.map(c => `<li>${esc(humanizeCriterio(c))}</li>`).join("")}
        </ul>
        <p class="verify-hint">El detalle de cada tarea: <code>fragua status</code>.</p>
      </div>` : ""}
    </div>
  `;
}

function formatDate(iso) {
  try {
    return new Date(iso).toLocaleString("es", { dateStyle: "short", timeStyle: "short" });
  } catch { return aTexto(iso); }
}

// ─── SSE + Carga inicial ─────────────────────────────────────────────────────

let lastHash = "";

export function recargar() {
  fetch("/verificar")
    .then(r => r.json())
    .then(data => {
      const hash = JSON.stringify(data);
      if (hash !== lastHash) { lastHash = hash; render(data); }
    })
    .catch(() => {
      lastHash = ""; // al volver la conexión se repinta aunque el dato no haya cambiado
      const container = document.getElementById("view-verify");
      if (container) container.innerHTML = `<p class="error">No se puede conectar con el servidor de Fragua.</p>`;
    });
}

export function init() {
  recargar();
  // Refrescar verificación cuando cambia estado.json (via SSE o fallback polling)
  onEstado(recargar);
}
