# Verificación: hooks y guardián neutrales

> Estado: verificación sin aprobar. La spec sigue en borrador: la aprobación es del dueño.
> Fecha: 2026-12-02/03. Equipo: Windows 11, Node 24. Rama `tmp/arq-guardian`.
> Nota de autoría: el sub-agente que implementó esta spec quedó interrumpido antes de escribir este archivo y de confirmar su trabajo; el arquitecto recuperó los cambios sin descartarlos, ejecutó las pruebas y escribió esta verificación.

## Criterios

| Criterio | Estado | Evidencia |
|---|---|---|
| CA-001-01 a CA-001-03 adaptador de salida por semántica de bloqueo | **Tiene prueba** | `tests/guardian-antigravity.test.js` (R001) |
| CA-001-04, CA-001-05 `entrada.js` con eventos de Antigravity: todo bloqueo es JSON `deny` con código 0 | **Tiene prueba** (proceso real con la copia autónoma; eventos con la forma documentada) | misma suite; **no probado en Antigravity** (no está instalado) |
| CA-001-06 constante de emergencia | **Tiene prueba** | misma suite |
| CA-001-07 orden legada con la misma salida | **Tiene prueba** | misma suite |
| CA-001-08 los anfitriones de código 2 no cambian | **Tiene prueba** | `tests/guardian-*.test.js`, `tests/hooks-anfitrion.test.js` |
| CA-002-01 a CA-002-06 traducción, plantilla, rutas críticas, notas y matriz | **Tiene prueba** | `tests/guardian-antigravity.test.js`, `tests/guardian-anfitriones-matriz.test.js`, `tests/guardian-exfiltracion.test.js` (ocho anfitriones) |
| CA-003-01 a CA-003-07 fusión no destructiva de hooks | **Tiene prueba** (la función es pura; su cableado en `init`/`update` es de la spec `2026-12-03-instalador-invertido`) | `tests/fusionar-hooks.test.js` |
| CA-004-01 a CA-004-06 hooks posteriores neutrales (`--contexto`, `--convenciones`) | **Tiene prueba** con la copia autónoma; **no probado en ninguna herramienta real** | `tests/hooks-posteriores.test.js` |
| CA-005-01 a CA-005-07 modelos y precios fuera del guardián | **Tiene prueba** | `tests/guardian-modelos-neutrales.test.js`, `tests/modelos-vigentes.test.js`, `tests/integration.test.js`; `scripts/generar-precios-guardian.mjs --verificar` |
| CA-006-01 a CA-006-03 orden de credenciales declarado y avisado | **Tiene prueba** | `tests/guardian-modelos-neutrales.test.js` (R006) |
| CA-006-04 `fragua doctor` muestra el orden | **Tiene prueba** (la suite de R006) | misma suite |
| CA-007-01, CA-007-02 copia autónoma coherente | **Tiene prueba** | `tests/guardian-autonomo*.test.js`, `tests/doctor-guardian-autonomo.test.js`, `tests/hooks-posteriores.test.js` |

## Qué decidía el registro de modelos del guardián

Trazado en la sección 6 de la spec: `ANTHROPIC_ONLY_AGENTS` y el «respaldo garantizado en Anthropic» solo alimentaban dos campos del registro de consumo. **Ninguna llamada a un modelo se decidía ahí.** Se sustituyeron por niveles neutrales y `provider: null`.

## Lo que NO está verificado

- Antigravity no está instalado: el hook, su matcher `*`, el directorio de trabajo del proceso y qué hace con un código distinto de 0 salen de la documentación. Según ella y el spike, el hook **falla abierto**.
- Cursor, Copilot, Windsurf y opencode: sin probar.
- Los hooks posteriores en Codex y Gemini: no se ejecutó una sesión con modelo que los dispare desde aquí (ver la spec de pruebas por anfitrión).
- El envoltorio `|| exit 2` no aplica a Antigravity y sigue desactivado por defecto en las demás.

## Resultados de las pruebas

Ejecutadas por el arquitecto al recuperar el trabajo (2026-12-02, Windows 11, Node 24, con otra suite corriendo en la misma máquina):

- Grupo del guardián, hooks, doctor, perfiles, modelos, presupuesto, memoria e integración (`node --test` sobre esos archivos): **1150 pruebas, 1126 pasan, 0 fallan, 20 saltadas, 4 pendientes**.
- `scripts/generar-precios-guardian.mjs --verificar`, `scripts/generar-skills.mjs --verificar`, `scripts/generar-anfitriones.mjs --verificar` y `npm run typecheck`: sin errores.
- No se ejecutó la suite completa en esta rama (se ejecuta tras fusionar).

## Texto para CHANGELOG e INDICE

### Añadido y cambiado (2026-12-03; spec `2026-12-03-hooks-y-guardian-neutrales`, borrador)

- Adaptador del hook de Antigravity (`.agents/hooks.json`): bloquea imprimiendo JSON `deny` y saliendo con 0, porque un código distinto de 0 se ignora. Fusión no destructiva de la configuración de hooks de cada herramienta. `entrada.js` gana `--contexto` y `--convenciones`: el seguimiento de contexto y la validación de convenciones dejan de ser exclusivos de Claude Code donde la herramienta tiene un evento posterior. El guardián ya no fija modelos ni precios de un proveedor (tabla generada desde `core/precios.js`) y el orden de credenciales se declara, se avisa y se muestra en `fragua doctor`.

INDICE: | 2026-12-03-hooks-y-guardian-neutrales | Hook de Antigravity, fusión de hooks, posteriores neutrales, guardián sin proveedor preferido, orden de credenciales declarado | borrador (implementada; **sin aprobar**) |
