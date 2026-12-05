---
spec_id: 2026-11-27-aprobacion-verificable-en-todos-los-caminos
fecha_verificacion: 2026-11-28
veredicto: IMPLEMENTADO_PENDIENTE_DE_VERIFICACION_INDEPENDIENTE  # lo escribe quien implementó; no sustituye la verificación independiente ni la ratificación del dueño
---

# Verificación: 2026-11-27-aprobacion-verificable-en-todos-los-caminos

## Veredicto: **IMPLEMENTADO, sin verificación independiente**

Lo escribe quien implementó (por delegación del dueño, pendiente de ratificar). Cada criterio dice qué prueba lo demuestra, qué no se pudo probar y qué quedó sin hacer. Ninguna fila de este documento afirma algo que no tenga prueba o que no esté marcado [NV] / «no hecho». La spec conserva su estado.

Pruebas nuevas: `tests/aprobacion-verificable.test.js` (la mayoría estuvo en rojo antes del código; ver «Rojo previo»). Pruebas existentes modificadas: una aserción de `tests/evidencia-cadena.test.js` (`spec.aprobada === true` pasa a `spec.aprobacion === 'declarada'`, porque ese era justo el fallo).

## Criterios de aceptación

| CA | Prueba | Estado |
|---|---|---|
| CA-001-01 | `tests/aprobacion-verificable.test.js`, «CA-001-01»: recorre el repositorio (sin `node_modules`, `tests`, `docs`) y exige que los únicos llamadores de `.advance(` sean `cli/runner.js` (con `verificarSpec`) y `core/engine-cli.js` (solo `advance('code')` literal, precedido por la comprobación de aprobación); en `core/mcp` y `core/api` no hay `advance`, `setPipelineStep`, `forceStep`, `pipeline_step:` ni `spec_aprobado:`. Un llamador nuevo hace fallar la prueba hasta que alguien lo revise | ✅ (prueba por inspección; no puede ver un llamador dinámico ni uno fuera de los directorios recorridos) |
| CA-001-02 | «CA-001-02»: `advance` spec→plan con estado escrito a mano (booleano `true`, sin registro) falla y, con registro, avanza; `forge step plan` sale con código ≠ 0 y dice «fragua aprobar spec». Para `fragua run`/`resume` ver CA-002-01 | ✅ para `forge step`, `run` y `resume`. No hay más llamadores (CA-001-01) |
| CA-001-03 | «CA-001-03»: `forceStep` solo admite `idea` (cualquier otro paso lanza y no cambia el estado); `setPipelineStep` no sitúa el pipeline en `plan`/`tasks`/`code`/`done`, con y sin `force` | ✅ para esos dos métodos. `ProjectMemory.update({ pipeline_step })` **sigue escribiendo cualquier campo** (límite declarado en `docs/api-reference.md`); lo que cambia es que `run` y la evidencia ya no se fían de ese campo |
| CA-002-01 | «CA-002-01 (ciclo)», «(clasico)», `resume`, `fase_actual: "implementacion"` sin `pipeline_step`, y `pipeline_step` `plan`/`tasks`/`done`: todos salen ≠ 0 con el motivo de `verificarAprobacionDeSpec` y **sin** imprimir «Ejecutando…», «Motor: ciclo verificado» ni «Docker». La puerta (`exigirAprobacionDeSpec` en `core/engine-cli.js`) va justo después de construir las dependencias, antes de proveedor, Docker o cambiar nada | ✅ |
| CA-002-02 | «CA-002-02»: con `--force` la ejecución sigue, se imprime «aprobación de spec no verificada, forzado (--force): …» y queda un evento `pipeline_step_forzado` (el mismo que `step --force`, con `from` = la etapa y el motivo «sin comprobar la aprobación registrada…») en `.sdd/events.jsonl`, firmado: la prueba comprueba la firma con `eventoForzadoValido` | ✅ con una diferencia respecto a la redacción: **el evento no exige un motivo dado por la persona** (`run --force` no lo pedía y no se cambió la interfaz; el motivo lo escribe el motor); sin clave local quedaría sin firma. Ver decisión 2 |
| CA-002-03 | «CA-002-03»: spec cambiada tras aprobarse, registro sin clave local (estado del usuario borrado) y registro con la firma rota: se detiene con el motivo de `verificarAprobacionDeSpec` | ✅. La recuperación de un registro ilegible por pérdida de clave **no se implementó** (pregunta abierta 3): falla cerrado y hay que aprobar de nuevo |
| CA-003-01 | «CA-003-01…»: `spec.aprobacion` ∈ `verificada` (registro firmado y vigente con el hash actual), `declarada` (solo el booleano, sea `true` o `false`) y `sin_dato` (sin booleano ni registro). El campo `aprobada` desaparece | ✅ |
| CA-003-02 | «CA-003-02 (hostil)»: spec cambiada tras aprobarse, registro manipulado, registro sin clave (otro `FORGE_HOME`) y registro con forma inválida: nunca `verificada`. Más una prueba de inspección: el literal `'verificada'` aparece una sola vez en `core/evidencia/cadena.js`, junto a `buscarAprobacion(` | ✅ |
| CA-003-03 | «CA-003-01/03/04»: con `verificada`, `evidencia.aprobador` = `{ email, nombre, usuarioSO, cuando }` del registro y desaparece `omitidos.aprobador`; en los demás casos sigue `null` con motivo | ✅ |
| CA-003-04 | La misma prueba: `spec.aprobacion_nota` = «firma local, no verificable por terceros…» cuando es `verificada` | ✅ (solo en el bloque `spec`; `forge verificar` no imprime la nota en su salida de texto: no se tocó `cli/verificar.js`) |
| CA-004-01 | «CA-004-01» (11 casos que bloquean, 5 que pasan), hook real en proceso aparte: se bloquea `Write`/`Edit`/`MultiEdit` sobre `.sdd/estado.json` cuyo contenido, `old_string` o `new_string` nombre `spec_aprobado` o `pipeline_step`, y `Bash`/`PowerShell` que escriban ese archivo (redirección, `sed -i`, `node -e`, `Set-Content`, con `cd` previo, o con el campo en otro segmento de la tubería). Pasan `Edit` de otros campos, `cat`, `fragua step`, lecturas con `node -e` y escrituras de otros archivos | ✅ **parcial por decisión**: es protección por contenido, no un bloqueo del archivo (decisión 3). Un `Edit` cuyo texto no nombre el campo (`old_string` `false,`) o un script ejecutado después no se ven: red de seguridad, no límite. [NV] el guardián en Gemini, Codex y Windsurf (falla abierto, plan §3.9) |
| CA-004-02 | «CA-004-02»: ningún `commands/**/*.md` asigna `.pipeline_step =` / `.spec_aprobado =` ni escribe `"spec_aprobado": true`; `commands/sdd.construir.md` (que avanzaba la etapa con `node -e`) ahora usa `fragua step <paso>`. `commands/sdd.planificar.md:414` y `:486` escriben `plan_aprobado`, **no** `spec_aprobado` ni la etapa: no se tocaron | ✅ para los campos de la spec. La aprobación del **plan** (`plan_aprobado`) sigue siendo un booleano escrito a mano: fuera del alcance de esta spec |
| CA-004-03 | — | ❌ **no hecho**. No existe en el código un «informe del modo agente anfitrión» que emita «aprobado» ni un nivel; depende de la spec `nivel-de-garantia-en-evidencia` (otro agente) y de un modo que no está implementado |
| CA-005-01 | «CA-005-01/02»: `docs/GARANTIAS-Y-LIMITES.md` (fila nueva en «Límites») y `docs/limitations.md` (fila nueva) dicen que la clave HMAC es legible por el mismo usuario del sistema, que un agente podría fabricar registros o teclear el código desde un seudoterminal, que la firma es local y no verificable por terceros y que el cierre real exige llavero del SO o firma asimétrica | ✅ |
| CA-005-02 | Las mismas pruebas fallan si desaparece cualquiera de esas cinco expresiones de los dos documentos | ✅ |

## Rojo previo

Antes del código, `tests/aprobacion-verificable.test.js` tuvo 21 de 28 pruebas en rojo (las 7 verdes eran la inspección de llamadores, las rutas ya cerradas de `forge step` y las pruebas unitarias del verificador que acababa de añadir como esqueleto) y, para HU-004, 12 de 19 en rojo. Los motivos eran los esperados: `run`/`resume` ejecutaban con `pipeline_step: "code"` escrito a mano, `forceStep('code')` y `setPipelineStep('plan', true)` no lanzaban, la evidencia no tenía `aprobacion`, el hook dejaba escribir `spec_aprobado`.

## Decisiones tomadas por delegación (pendientes de ratificar)

1. **`fragua run`/`resume` verifican siempre** (pregunta abierta 2: «se propone siempre»), no solo cuando no viene de `forge step`. Se exige a partir de la etapa `plan` (`plan`, `tasks`, `code`, `done`) y ante una etapa desconocida (falla cerrado); en etapas anteriores no se exige, porque el modo ciclo ya las rechaza sin `--force` y el clásico nunca miró la etapa. Un proyecto que usa `/sdd.*` en el anfitrión y escribió `spec_aprobado: true` a mano deberá ejecutar `fragua aprobar spec` en una terminal antes de `fragua run`.
2. **`--force` en `run`/`resume`**: conserva su efecto, avisa y deja un evento `pipeline_step_forzado` firmado (con `quien`), el mismo tipo y forma que `step --force`, para no añadir un tipo de evento al contrato. No se añade un motivo obligatorio para no cambiar la interfaz; se puede añadir (decisión del dueño).
3. **`.sdd/estado.json` protegido por contenido** (`spec_aprobado`, `pipeline_step`), no bloqueado entero: los comandos `/sdd.*` escriben otros campos del mismo archivo (`plan_aprobado`, `especificacion_activa`…) y un bloqueo total rompería el flujo del anfitrión. El riesgo del bloqueo total sigue en la pregunta abierta 1.
4. **`forceStep` limitado a `idea`** y **`setPipelineStep` nunca a `plan` o posterior** (ni con `force`). Cualquier uso legítimo previo pasa por `advance`.
5. **Evidencia**: `spec.aprobada` (booleano) se sustituye por `spec.aprobacion` (`verificada`/`declarada`/`sin_dato`) y `aprobador` pasa de «siempre null» a un objeto cuando consta. Cambio visible en `docs/contrato/resultado-verificar.schema.json`, que sube a **1.3** con su copia congelada en `tests/fixtures/contrato/v1.3/` (`formato` sigue en 1). **Si otra rama (la del campo `garantia`) también sube a 1.3, al fusionar hay que dejar una sola 1.3 que reúna ambos cambios.** Los informes ya registrados siguen verificándose: el hash cubre su contenido tal cual se escribió.
6. **Registro ilegible (pregunta abierta 3)**: no se implementó recuperación; falla cerrado y se vuelve a aprobar. No hay salto posible.

## Riesgos residuales y lo que no se probó

- La clave HMAC la lee el mismo usuario del SO: un agente con tus permisos puede fabricar registros o abrir un seudoterminal y teclear el código. Esta spec no lo cierra (fuera de alcance: llavero/firma asimétrica) y queda dicho en `docs/GARANTIAS-Y-LIMITES.md`, `docs/limitations.md` y en la propia evidencia.
- `ProjectMemory.update()` sigue sin comprobar aprobaciones.
- El guardián de `estado.json` es una red de seguridad por contenido; el anfitrión que falla abierto (Gemini, Codex, Windsurf) no lo aplica [NV].
- `fragua verificar` calcula `verificada` con `buscarAprobacion` sobre el `spec.md` de `spec_activa`; si el proyecto aprobó otro archivo (`spec_draft_path`) la evidencia dice `declarada`: más estricto que `forge step`, nunca más laxo.
- Quedan sin probar con un modelo real (no se usa ninguno): todo lo que dependa del proveedor.
