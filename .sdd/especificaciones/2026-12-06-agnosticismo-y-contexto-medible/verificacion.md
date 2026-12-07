# Verificación: igual en cuatro herramientas, con contexto acotado, memoria útil y medición

> Autoevaluación de Claude, sin revisión independiente. 2026-12-05. La spec sigue en borrador.
> Todo se probó en Windows, con dobles y con el proveedor de pruebas. Ninguna herramienta anfitriona ni ningún modelo real.

## Criterios

| Criterio | Estado | Prueba o nota |
|---|---|---|
| CA-001-01 | Con prueba parcial | El texto de la skill de memoria se corrigió; `tests/adaptacion-garantias.test.js` y las pruebas de la memoria cubren la conducta. Ninguna prueba compara texto y código de forma general |
| CA-002-01 | Con prueba sobre dobles | `tests/plugin-opencode.test.js`, `tests/hooks-anfitrion.test.js` |
| CA-002-02 | A medias | `tests/agentes-nativos.test.js` (mira la edición **y la terminal**): hay prueba de que el deny de edición y de terminal queda **escrito** en la configuración de opencode, en las dos formas de permiso (`permissions` en la versión 2, `permission` en la 1), para los siete agentes de solo lectura, también `revisor` e `investigador` (decisión D6; en las demás herramientas conservan la terminal). **No** se ha probado en opencode real que la herramienta respete ese deny, y el fallo upstream #5894 (el guardián de la extensión puede no ver las llamadas de un subagente) solo consta en la auditoría del 2026-12-05: no se comprobó aquí |
| CA-003-01 | Con prueba en simulación | `tests/guardian-falla-cerrado-envuelto.test.js`. Si la herramienta no lanza el programa, la acción pasa |
| CA-003-02 | Con prueba | `tests/guardian-probar.test.js` (incluye proyectos hostiles en las cuatro herramientas: no se ejecuta un hook que no sea el de Fragua; caso benigno; en opencode se ejercitan las dos interfaces de la extensión, la 1 y la 2, y solo la excepción del guardián es bloqueo; se exige el mismo veredicto). Es simulación: no prueba que la herramienta real cargue el hook |
| CA-003-03 | Con prueba, salvo un punto | `tests/guardian-identidad-restrictiva.test.js`, `tests/decisions-agente-neutral.test.js`. La lectura del guion de memoria en terminal no tiene prueba propia |
| CA-004-01 | Con prueba con el proveedor de pruebas | `tests/ciclo-compactar.test.js`, `tests/ciclo-compactacion.test.js`, `tests/ciclo-config-contexto.test.js` |
| CA-004-02 | Con prueba | `tests/ciclo-leer-skill.test.js`: lista de skills y carga a demanda dentro del perfil |
| CA-004-03 | Con prueba | `tests/ciclo-contratos.test.js`: el contrato por turnos nombra las seis herramientas del perfil (incluida `leer_skill`), construidas desde `HERRAMIENTAS_CODER`, y no promete ninguna otra |
| CA-004-04 | Con prueba con el proveedor de pruebas | `tests/ciclo-compactar.test.js` y `tests/ciclo-compactacion.test.js`: tras muchas compactaciones seguidas el primer mensaje lleva un solo resumen (el último, que integra el anterior) y no pasa de su tamaño original más el tope de un resumen. **Falta probarlo con un modelo real**: no se sabe si el resumen que integra el anterior conserva lo importante |
| CA-005-01 | Con prueba | `tests/memoria-consulta.test.js` (descarta las entradas con fecha futura), `tests/ciclo-compactacion.test.js` |
| CA-005-02 | Con prueba con el proveedor de pruebas | `tests/ciclo-memoria-tarea.test.js` y `tests/ciclo-motor.test.js`: una entrada por archivo tocado, determinista («tocado por la tarea <id>: <descripción>»), cero llamadas a un modelo y el gasto no cambia (también que no escribe a través de un enlace o una unión; el caso del enlace simbólico de archivo queda NO VERIFICADO en un Windows sin permiso para crearlos). **Límite:** la entrada no describe el cambio del archivo, solo dice que la tarea lo tocó |
| CA-005-03 | Con prueba, salvo un camino | `tests/guardian-memoria-maquina.test.js` (comodines, copia a la carpeta y `sqlite3`; las notas `.md` siguen editables). Otros clientes de base de datos (`duckdb`) no se detectan |
| CA-005-04 | Con prueba | `tests/memoria-consulta.test.js`, `tests/agent-memory.test.js` y `tests/ciclo-motor.test.js`: techo de 2000 entradas y 1 MiB, caducidad de lo vencido y de lo de más de 90 días, y la entrada más reciente de cada archivo se conserva mientras quepa; la poda corre dentro de la escritura de la máquina (hook de memoria y ciclo). **Límites:** dos escrituras simultáneas dejan la poda para la siguiente; con más archivos que topes cae la última de los más antiguos |
| CA-006-01 | Con prueba con el proveedor de pruebas | `tests/evals/medir.test.js`. **Ningún modelo medido** |
| CA-006-02 | Con prueba | `tests/ciclo-metricas.test.js` |
| CA-006-03 | A medias | `tests/evals/medir.test.js` y `tests/ciclo-compactacion.test.js`: `evals/medir.mjs --ciclo` ejecuta el ciclo verificado por intento y lee el historial máximo y las compactaciones de sus eventos (`ciclo:historial` con `bytes`, `ciclo:compactacion` con `bytes_antes` y `bytes_despues`). Solo se ejecutó con el proveedor de pruebas y un corredor de referencia en proceso (no mide ningún modelo ni ejecuta código). **La ruta con proveedor real y entorno aislado (Docker o `aislado-so`) no se ha ejecutado**, no hay medición con un modelo real y se omiten las tareas de rol `qa` |
| CA-007-01 | A medias | `tests/aislamiento-so.test.js` con un ejecutor falso (la prueba real se salta), `tests/aislamiento-so-evidencia.test.js`. **Nunca ejecutado en Linux ni en macOS** |
| CA-008-01 | Con prueba sobre el texto del flujo | `tests/pipeline-secretos-y-revision.test.js`. Una pasada local de la misma herramienta sobre la historia no halló nada; el flujo no se ha ejecutado |

## Desviaciones respecto de lo planeado (auditoría independiente del 2026-12-05)

1. **OTel sin colector real.** La exportación OTLP/JSON de trazas se probó contra un servidor HTTP local de la propia prueba (`tests/telemetria-otlp.test.js`); no consta ninguna ejecución contra un colector OpenTelemetry real (Jaeger u otro), y `docs/SEGURIDAD-AGENTICA.md` lo deja pendiente del dueño.
2. **Sin revisión de cierre.** No se hizo la revisión de código ni la de seguridad que pide la constitución para cambios de confinamiento (envoltorio del guardián, extensión de opencode, compactación, memoria). Hasta que otra persona o agente que no lo escribió la haga, todo lo de arriba es autoevaluación.
3. **Sin cifras de la suite sobre el commit final.** Las pruebas citadas pasan aisladas, archivo por archivo; no hay una pasada completa de la suite sobre el commit final de esta spec.
4. **Fase 0 sin implementar.** El plan preveía una fase 0 de compactación del historial; no se implementó porque la compactación ya existía y la premisa del plan era incorrecta. Es una desviación declarada, no un defecto.
5. **`fallaAbierto` sigue siendo `true` en los perfiles de Codex y Antigravity** (`core/enrutador/perfiles.js`) aunque la orden registrada convierte error, demora o respuesta vacía en bloqueo. El dato describe a la herramienta, no a la orden; los textos ya dicen una sola frase (C0-07) y el cambio del dato queda para C2-04.
6. **`evals/medir.mjs`, sin `--ciclo`, no ejercita el ciclo** (era lo que había al cerrar CA-006-01). Hace una llamada por intento, sin conversación: no mide compactación ni memoria (`evals/arnes/metricas.js` lo declara), salvo que se le pase un registro de eventos con `--eventos`. Desde el commit `c0145571` existe `--ciclo` (CA-006-03, a medias): ejecuta el ciclo, pero solo se ha corrido con el proveedor de pruebas. CA-006-01 se probó con el proveedor de pruebas; ningún modelo medido.
7. **Subagentes de solo lectura en opencode.** `revisor` e `investigador` conservaban la terminal en opencode (ver CA-002-02). La decisión D6 se la quitó (`a2520a7`); queda declarado en `docs/ANFITRIONES.md` que no se ha visto aplicado dentro de opencode.
8. **La memoria por archivo del ciclo ya no la resume un modelo.** La spec original la hacía escribir por un modelo con tope de gasto; por la decisión D4 del dueño es determinista y no gasta (ADR-77, decisión 5). El precio: la entrada no describe el cambio del archivo.

## Límites

- La memoria del ciclo guarda en `.sdd/memoria/` una entrada determinista (sin texto de ningún modelo), redactada y recortada. La escribe el motor en una ruta fija; como ya no sale de una salida de modelo, la tensión con la restricción de la constitución sobre escrituras desde salidas de modelo queda reducida a la ruta y al texto fijo.
- La memoria del ciclo solo se activa con `fragua run`.
- La revisión de solicitudes con un modelo y el borrador para GitLab no se han ejecutado.
- ADR-77 y ADR-78 están en propuesta.
