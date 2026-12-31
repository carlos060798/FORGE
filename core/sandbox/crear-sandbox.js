/**
 * crear-sandbox.js — Comprobaciones previas y construcción del SandboxRunner (compartido)
 *
 * Lo usan `fragua run` (core/engine-cli.js) y `fragua verificar` (core/verificar). Es la extracción
 * sin cambios de comportamiento de lo que hacía `prepararCiclo`: quien llama decide cómo mostrar
 * cada causa y con qué código de salida termina.
 */

import { DockerCli } from './docker-cli.js';
import { SandboxRunner } from './sandbox-runner.js';
import { comprobarProyecto } from './preparar-imagen.js';
import { avisoDeDependencias } from './gestores.js';
import { espacioDe } from './manifiestos.js';
import { runtimePermitido } from './politica.js';
import { AVISO_AISLADO_SO_SIN_PROBAR, MECANISMO_AISLADO_SO, comprobarAisladoSo, esMecanismoSo, errorAislamientoSoNoDisponible } from './aislamiento-so.js';
import { RunnerAisladoSo } from './runner-aislado-so.js';

/**
 * Todo lo que puede fallar antes de ejecutar nada: proyecto, mecanismo de aislamiento y Docker.
 * `salida`: 1 si el problema es del proyecto, 4 si falta el aislamiento.
 *
 * `plataforma` y `existe` solo los pasan las pruebas (aislado-so con un ejecutor falso).
 * @param {{ cwd: string, lenguaje: string, testCmd: string, runtime?: string, cli?: DockerCli, plataforma?: string, existe?: (n: string) => string|null }} o
 * @returns {Promise<{ ok: true, cli: DockerCli, version: string, aviso?: string, sinBloqueo?: boolean }
 *   | { ok: true, cli: undefined, version: string, mecanismoSo: 'bwrap'|'sandbox-exec', binario: string, aviso: string }
 *   | { ok: false, causa: 'proyecto'|'runtime_no_permitido'|'aislamiento_so_no_disponible'|'docker'|'runtime_docker', error: string, salida: 1|4 }>}
 */
export async function comprobarEntorno(o) {
  const problema = comprobarProyecto(o.cwd, o.lenguaje, o.testCmd);
  if (problema) return { ok: false, causa: 'proyecto', error: problema, salida: 1 };

  // El runtime lo escribe el archivo del proyecto: debe estar autorizado por el usuario (H-05)
  const permitido = runtimePermitido(o.runtime);
  if (permitido.ok === false) return { ok: false, causa: 'runtime_no_permitido', error: permitido.error, salida: 4 };
  // aislado-so (spec 2026-12-06, CA-007): Linux con bubblewrap y macOS con sandbox-exec; en lo demás se detiene. No mira Docker
  if (o.runtime === MECANISMO_AISLADO_SO) {
    const so = comprobarAisladoSo({ plataforma: o.plataforma, existe: o.existe, proyecto: o.cwd });
    if (so.ok === false) return { ok: false, causa: 'aislamiento_so_no_disponible', error: so.error, salida: 4 };
    return { ok: true, cli: undefined, version: so.mecanismo, mecanismoSo: so.mecanismo, binario: so.binario, aviso: AVISO_AISLADO_SO_SIN_PROBAR };
  }
  // Otro aislamiento de sistema operativo pedido y autorizado (`srt`): no implementado. Se detiene ANTES de mirar Docker para que nunca
  // se use el contenedor por defecto en su lugar ni se ejecute sin aislamiento (spec 2026-12-04-aislamiento-so-declarado)
  if (esMecanismoSo(o.runtime)) return { ok: false, causa: 'aislamiento_so_no_disponible', error: errorAislamientoSoNoDisponible(String(o.runtime)), salida: 4 };

  const cli = o.cli ?? new DockerCli({ proyecto: o.cwd });
  const disp = await cli.disponible();
  if (disp.ok === false) return { ok: false, causa: 'docker', error: disp.error, salida: 4 };

  // Un mecanismo de aislamiento pedido que Docker no tiene: nunca se usa el de por defecto en su lugar
  if (o.runtime) {
    const rt = await cli.runtimeDisponible(o.runtime);
    if (rt.ok === false) return { ok: false, causa: 'runtime_docker', error: rt.error, salida: 4 };
  }
  // Un archivo de bloqueo que no se respeta se dice antes de ejecutar nada
  const aviso = avisoDeDependencias(o.cwd, o.lenguaje);
  return { ok: true, cli, version: disp.version, ...(aviso ? { aviso, sinBloqueo: aviso.startsWith('No se respeta ') } : {}) };
}

/**
 * Con `sandbox.runtime: aislado-so`, el ejecutor de sistema operativo (vuelve a comprobar el mecanismo); si no, el contenedor.
 * @param {{ cwd?: string, runId: string, dirMotor: string, cli: DockerCli, lenguaje: string, testCmd: string,
 *   sandbox: { cpus: number, memoria: string, pids: number, timeout_s: number, salida_max_bytes: number, runtime?: string },
 *   plataforma?: string, existe?: (n: string) => string|null }} o
 */
export function construirSandbox(o) {
  if (o.sandbox.runtime === MECANISMO_AISLADO_SO) {
    const so = comprobarAisladoSo({ plataforma: o.plataforma, existe: o.existe, proyecto: o.cwd });
    if (so.ok === false) throw new Error(so.error);
    return new RunnerAisladoSo({
      runId: o.runId, dirMotor: o.dirMotor, cli: o.cli, lenguaje: o.lenguaje, testCmd: o.testCmd,
      timeoutMs: o.sandbox.timeout_s * 1000, salidaMaxBytes: o.sandbox.salida_max_bytes,
      mecanismo: so.mecanismo, binario: so.binario, plataforma: o.plataforma,
    });
  }
  return new SandboxRunner({
    runId: o.runId, dirMotor: o.dirMotor, cli: o.cli,
    lenguaje: o.lenguaje, testCmd: o.testCmd,
    espacio: o.cwd ? espacioDe(o.cwd) : null,
    descargarBase: true,   // la primera vez en un equipo, la imagen base se descarga (con red) en lugar de fallar
    limites: { cpus: o.sandbox.cpus, memoria: o.sandbox.memoria, pids: o.sandbox.pids },
    timeoutMs: o.sandbox.timeout_s * 1000,
    salidaMaxBytes: o.sandbox.salida_max_bytes,
    runtime: o.sandbox.runtime,
  });
}
