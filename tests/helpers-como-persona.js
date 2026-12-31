// @ts-check
/**
 * Quita del entorno de ESTA prueba lo que declara a un agente o a la integración continua. La firma se niega si lo ve
 * (core/aprobaciones-identidad.js), y la suite corre también desde un asistente y en CI. La persona de estas pruebas es de mentira
 * y solo firma en carpetas temporales. Se importa antes que nada.
 */
import { PERFILES } from "../core/enrutador/perfiles.js";

const SENALES = Object.values(PERFILES).flatMap((p) => [...p.senalesDeEntorno, ...(p.identidadAgente ? [p.identidadAgente] : [])]);
for (const k of ["CI", "FRAGUA_AGENTE", "FORGE_AGENTE", "FRAGUA_AGENT", "FORGE_AGENT", ...SENALES]) delete process.env[k];
