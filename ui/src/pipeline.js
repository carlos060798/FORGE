// @ts-check
import { onEstado } from "/src/sse.js";
import { aTexto, esc, objetos, propio } from "/src/texto.js";

// Vista 1 — Pasos. Pinta el objeto `estado-cambio` de GET /cambio, el mismo que `fragua status --json` y la herramienta
// MCP `estado` (E2-09). No calcula nada: cada texto de aquí es la palabra para un valor que ya viene decidido.

const SITUACION = { hecho: "Hecho", actual: "Aquí estás", pendiente: "Pendiente" };
const APROBACION = {
  vigente: "Especificación aprobada.",
  desactualizada: "La especificación cambió después de aprobarla.",
  sin_aprobacion: "La especificación está sin aprobar.",
  sin_spec: "Todavía no hay especificación.",
  no_comprobable: "No se puede comprobar el registro de aprobaciones.",
};
const COMPROBACION = { rojo: "Pruebas en rojo", verde: "Pruebas en verde" };
const ORIGEN = { ciclo: "del ciclo verificado", verificar: "de fragua verificar" };

/** @param {unknown} iso */
function fecha(iso) {
  if (!iso) return "sin fecha";
  const d = new Date(aTexto(iso));
  return Number.isNaN(d.getTime()) ? "sin fecha" : d.toLocaleString("es", { dateStyle: "short", timeStyle: "short" });
}

/** @param {string} id @param {string} titulo @param {string} cuerpo @param {string} [clase] */
function bloque(id, titulo, cuerpo, clase = "") {
  return `<section class="bloque ${clase}" aria-labelledby="${id}"><h3 id="${id}">${titulo}</h3>${cuerpo}</section>`;
}

function listaDePasos(e) {
  const pasos = objetos(e.pasos);
  if (pasos.length === 0) return "";
  return `<ol class="step-list">${pasos.map((p) => {
    const nombre = propio(SITUACION, p.situacion);
    const clase = nombre ? `step-${esc(p.situacion)}` : "";
    return `<li class="step-item ${clase}"${p.situacion === "actual" ? ` aria-current="step"` : ""}>
      <span class="step-num">${esc(p.numero)}</span><span class="step-nombre">${esc(p.nombre)}</span>
      <span class="step-situacion">${esc(nombre ?? p.situacion)}</span></li>`;
  }).join("")}</ol>`;
}

function aprobacion(a) {
  if (!a) return "";
  const huella = a.huellaAprobada ? ` Huella aprobada <code>${esc(aTexto(a.huellaAprobada).slice(0, 12))}</code>, ${esc(fecha(a.cuando))}.` : "";
  return bloque("t-aprobacion", "Aprobación", `<p>${esc(propio(APROBACION, a.estado) ?? a.estado)}${huella}</p>`);
}

function constancia(c) {
  if (!c) return bloque("t-constancia", "Última constancia", `<p>No hay ninguna comprobación registrada.</p>`, "neutro");
  const que = `${propio(COMPROBACION, c.tipo) ?? c.tipo} ${propio(ORIGEN, c.origen) ?? ""}`.trim();
  // La que ya no sirve se muestra sin color de resultado: es historia, no el estado de ahora
  const vale = c.sirveParaAvanzar === true;
  const clase = vale ? (c.tipo === "verde" ? "vale-verde" : "vale-rojo") : "neutro";
  return bloque("t-constancia", "Última constancia",
    `<p>${esc(que)}, ${esc(fecha(c.cuando))}.</p><p>${vale ? "Corresponde a lo que hay ahora." : "Anterior al estado actual: ya no sirve para avanzar."}</p>`, clase);
}

function siguiente(s) {
  if (!s) return "";
  const quien = s.actor === "persona" ? "Te toca a ti, en tu terminal" : "Pídelo en tu herramienta de código";
  return bloque("t-siguiente", "Siguiente paso", `<p>${quien}: <code class="cmd-badge">${esc(s.orden)}</code></p><p>${esc(s.texto)}</p>`, "siguiente");
}

function vista(e) {
  const titulo = e.paso ? `Paso ${esc(e.paso.numero)} de ${esc(e.paso.total)} — ${esc(e.paso.nombre)}`
    : e.lectura === "ilegible" ? "El estado de este proyecto no se puede leer" : "Aún no hay un proyecto de Fragua aquí";
  const nombre = e.cambio ? aTexto(e.cambio).replace(/^\d{4}-\d{2}-\d{2}-/, "").replace(/-/g, " ") : "";
  const forzados = objetos(e.forzados);
  return `
    <div class="pipeline-header">
      <h2 class="project-name">${titulo}</h2>
      ${nombre ? `<p class="cambio">${esc(nombre)}</p>` : ""}
      ${e.completado ? `<p class="cambio">Completado.</p>` : ""}
    </div>
    ${listaDePasos(e)}
    ${siguiente(e.siguiente)}
    ${e.paso ? aprobacion(e.aprobacion) : ""}
    ${e.paso ? constancia(e.constancia) : ""}
    ${forzados.length > 0 ? bloque("t-forzados", "Avances forzados", `<ul>${forzados.map((f) => `<li>${esc(f.de)} → ${esc(f.a)}, ${esc(fecha(f.cuando))}</li>`).join("")}</ul>`) : ""}
    ${e.sinConfirmar ? `<p class="last-update">La etapa anotada todavía no está confirmada.</p>` : ""}
    <div class="active-detail" id="active-agents-slot"><div id="agents-inline"></div></div>`;
}

// ─── Carga ───────────────────────────────────────────────────────────────────

let lastHash = "";

/** @param {string} html */
function pintar(html) {
  const container = document.getElementById("view-pipeline");
  if (container) container.innerHTML = html;
}

export function recargar() {
  fetch("/cambio")
    .then((r) => r.json())
    .then((data) => {
      const hash = JSON.stringify(data);
      if (hash === lastHash) return;
      lastHash = hash;
      pintar(data?.siguiente ? vista(data) : `<p class="error">${esc(data?.error ?? "No se puede leer el estado del proyecto.")}</p>`);
    })
    .catch(() => {
      lastHash = ""; // al volver la conexión se repinta aunque el dato no haya cambiado
      pintar(`<p class="error">No se puede conectar con el servidor de Fragua.</p>`);
    });
}

export function init() {
  recargar();
  onEstado(recargar);
}
