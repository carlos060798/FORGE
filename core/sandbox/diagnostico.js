/**
 * diagnostico.js — Comprobación de Docker para `fragua doctor`
 *
 * Docker es obligatorio para el ciclo verificado (ADR-02), así que `fragua doctor` lo comprueba
 * siempre, haya o no `sandbox.runtime`: disponibilidad, versión, tiempo de respuesta e imágenes
 * base. Cada consulta tiene un tiempo máximo corto para que el diagnóstico no se cuelgue.
 *
 * Cuando no está disponible, distingue «no instalado» de «instalado pero no arrancado» y dice qué
 * hacer en cada caso (spec 2026-11-09-puerta-de-entrada-solo-dev, CA-002-02).
 */

import { DockerCli } from './docker-cli.js';
import { PUERTA } from '../instalacion/puerta-de-entrada.js';
import { nombresDe, ordenDe } from '../instalacion/invocacion.js';
import { IMAGENES_BASE } from './preparar-imagen.js';

/** Espera por consulta; `DockerCli` repite una vez, así que el peor caso son dos esperas. */
export const TIMEOUT_DOCTOR_MS = 5_000;

/**
 * @typedef {{ nivel: 'info'|'aviso', texto: string, problema?: boolean }} LineaDiagnostico
 */

/**
 * Clasifica el texto de error de `DockerCli.disponible()`. El orden importa (revisión independiente 2026-11-10, hallazgo 3):
 * 1. `sin_permisos`: el demonio existe pero este usuario no puede hablarle («permission denied … docker daemon socket»).
 * 2. `no_instalado`: SOLO si el ejecutable `docker` no existe (`spawn docker ENOENT`, «command not found», «is not recognized»).
 *    «no such file or directory» o «not found» a secas NO bastan: `dial unix /var/run/docker.sock: no such file` es un demonio parado.
 * 3. `no_arrancado`: el ejecutable responde pero el demonio no (tubería o socket cerrados, «Is the docker daemon running»).
 * 4. `otro`: tiempo agotado u otra causa.
 * @param {string} error
 * @param {string} [plataforma]  `process.platform` por defecto (inyectable en pruebas)
 * @returns {{ causa: 'sin_permisos'|'no_instalado'|'no_arrancado'|'otro', accion: string }}
 */
export function clasificarFalloDocker(error, plataforma = process.platform) {
  const e = error.toLowerCase();
  if (/permission denied|access is denied|acceso denegado/.test(e)) {
    return {
      causa: 'sin_permisos',
      accion: plataforma === 'win32'
        ? 'Docker está instalado pero tu usuario no tiene permiso para usarlo: añádelo al grupo «docker-users» (como administrador) y vuelve a iniciar sesión'
        : 'Docker está instalado pero tu usuario no tiene permiso para usarlo: `sudo usermod -aG docker $USER`, vuelve a iniciar sesión y ejecuta fragua doctor otra vez',
    };
  }
  if (/spawn docker enoent|command not found|is not recognized|no se reconoce como un comando|docker: not found/.test(e)) {
    return {
      causa: 'no_instalado',
      accion: plataforma === 'win32'
        ? 'Docker no está instalado: instala Docker Desktop (https://www.docker.com/products/docker-desktop/) y vuelve a ejecutar fragua doctor'
        : 'Docker no está instalado: instala Docker Engine o Docker Desktop y vuelve a ejecutar fragua doctor',
    };
  }
  if (/daemon|dockerdesktoplinuxengine|docker_engine|docker\.sock|pipe|socket|cannot connect|connection refused|error during connect|failed to connect/.test(e)) {
    return {
      causa: 'no_arrancado',
      accion: plataforma === 'win32'
        ? 'Docker está instalado pero no arrancado: abre Docker Desktop, espera a que diga «Engine running» y vuelve a ejecutar fragua doctor'
        : 'Docker está instalado pero el demonio no responde: arráncalo (p. ej. `sudo systemctl start docker`, o abre Docker Desktop) y vuelve a ejecutar fragua doctor',
    };
  }
  return { causa: 'otro', accion: 'Sin Docker el ciclo verificado no empieza (código de salida 4). Para probar en tu equipo, sin aislamiento: pon pruebas_en: equipo en la cabecera de la especificación y apruébala (fragua aprobar spec)' };
}

/**
 * @param {{ docker?: Pick<DockerCli, 'disponible'|'existeImagen'>, ahora?: () => number, plataforma?: string, admiteEquipo?: boolean }} [opciones]
 *   `docker`: cliente inyectable (pruebas). Por defecto, uno real con espera corta.
 *   `admiteEquipo`: false cuando el proyecto o su modo exigen aislamiento; entonces no se ofrece ninguna salida sin él.
 * @returns {Promise<{ ok: boolean, version?: string, ms?: number, causa?: 'sin_permisos'|'no_instalado'|'no_arrancado'|'otro', lineas: LineaDiagnostico[] }>}
 */
export async function diagnosticarDocker(opciones = {}) {
  const docker = opciones.docker ?? new DockerCli({ timeoutConsultaMs: TIMEOUT_DOCTOR_MS });
  const ahora = opciones.ahora ?? Date.now;
  /** @type {LineaDiagnostico[]} */
  const lineas = [];

  const t0 = ahora();
  const disp = await docker.disponible();
  const ms = Math.max(0, ahora() - t0);

  if (disp.ok === false) {
    const { causa, accion } = clasificarFalloDocker(disp.error, opciones.plataforma);
    const admiteEquipo = opciones.admiteEquipo ?? true;
    const salida = admiteEquipo ? '; no hace falta si tu especificación dice pruebas_en: equipo' : '';
    const queHacer = admiteEquipo || causa !== 'otro' ? accion : 'Sin Docker el ciclo verificado no empieza (código de salida 4): corrige el error de arriba y vuelve a ejecutar fragua doctor';
    lineas.push({ nivel: 'aviso', problema: true, texto: `${disp.error} — es obligatorio para el ciclo aislado (código de salida 4)${salida}` });
    lineas.push({ nivel: 'aviso', texto: `  Solución: ${queHacer}` });
    return { ok: false, ms, causa, lineas };
  }

  lineas.push({ nivel: 'info', texto: `Docker ${disp.version} disponible ✓ (respondió en ${ms} ms)` });
  if (ms > 2_000) {
    lineas.push({ nivel: 'aviso', texto: `Docker tardó ${ms} ms en responder: el ciclo puede ir lento o agotar tiempos de consulta` });
  }

  for (const imagen of [...new Set(Object.values(IMAGENES_BASE))]) {
    let presente = false;
    try { presente = await docker.existeImagen(imagen); } catch { /* sin respuesta: se trata como ausente */ }
    lineas.push(presente
      ? { nivel: 'info', texto: `Imagen base ${imagen} presente ✓` }
      : { nivel: 'info', texto: `Imagen base ${imagen} no está en el equipo: se descargará (necesita red) la primera vez que un proyecto la use` });
  }
  return { ok: true, version: disp.version, ms, lineas };
}

/** Los cinco comandos del camino principal y para qué sirve cada uno. */
const CAMINO = Object.freeze([
  ['sdd.especificar', 'la idea se convierte en una spec que apruebas tú (fragua aprobar spec)'],
  ['sdd.planificar', 'plan técnico'],
  ['sdd.tareas', 'tareas pequeñas y verificables'],
  ['sdd.implementar', 'el ciclo escribe pruebas y código y las ejecuta donde elegiste en la spec (tu equipo o Docker)'],
  ['sdd.estado', 'dónde va el proyecto y qué espera de ti'],
]);

/**
 * Texto de la sección «Siguiente paso» de `fragua doctor` (CA-002-01): el camino de cinco comandos y qué
 * hacer si falta Docker. Nombra las herramientas instaladas y escribe cada comando como ellas lo invocan
 * (spec 2026-12-02-salidas-y-textos-instalados-honestos, CA-002-01). Puro, para probarlo sin ejecutar el diagnóstico.
 * @param {{ dockerOk: boolean, rutaGuia?: string | null, herramientas?: import('../enrutador/perfiles.js').Perfil[], sinEquipo?: string | null, siguiente?: { actor: string, orden: string, texto: string } | null }} estado
 *   `siguiente`: en la ruta guiada, el mismo siguiente paso que dicen `fragua` y `status`; sin él, el camino de la ruta técnica
 *   `sinEquipo`: por qué este proyecto no admite pruebas fuera de Docker (null: las admite)
 * @returns {string[]}
 */
export function textoSiguientePaso({ dockerOk, rutaGuia = null, herramientas = [], sinEquipo = null, siguiente = null }) {
  const varias = herramientas.length > 1;
  // Con varias herramientas la lista usa el nombre del comando y debajo va la forma de cada una
  const orden = (/** @type {string} */ c) => (varias ? c : ordenDe(herramientas[0] ?? null, c));
  const ancho = Math.max(...CAMINO.map(([c]) => orden(c).length));
  const donde = varias ? `tu herramienta (${nombresDe(herramientas)})` : nombresDe(herramientas);
  const lineas = siguiente ? [
    `${siguiente.actor === 'persona' ? 'En tu terminal' : 'En el chat de tu asistente'}: ${siguiente.orden}`,
    siguiente.texto,
  ] : [
    `Abre ${donde} en este proyecto y sigue el camino de cinco comandos:`,
    ...CAMINO.map(([c, para]) => `  ${orden(c).padEnd(ancho)}  → ${para}`),
  ];
  if (!siguiente) lineas.push(`Antes de construir ${PUERTA.tecnico.resumen}.`);
  if (varias && !siguiente) {
    lineas.push('Cómo se pide en cada una:');
    for (const p of herramientas) lineas.push(`  ${p.nombre}: ${CAMINO.map(([c]) => ordenDe(p, c)).join(' → ')}`);
  }
  if (!dockerOk) {
    const construir = siguiente ? 'construir' : orden('sdd.implementar');
    lineas.push(sinEquipo === null
      ? `Sin Docker, ${construir} funciona si tu spec aprobada dice pruebas_en: equipo (sin aislamiento); si pide Docker, no arranca (código 4)`
      : `Sin Docker, ${construir} no arranca en este proyecto (código 4), porque ${sinEquipo}.`);
  }
  // La ruta que se cita tiene que existir en el proyecto: si no se copió, se dice dónde está de verdad
  lineas.push(rutaGuia ? `Guía: ${rutaGuia}` : 'Guía: docs/PRIMEROS-15-MINUTOS.md del repositorio de Fragua (no se copió a este proyecto)');
  return lineas;
}
