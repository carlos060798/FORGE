# Contrato público de Fragua

<!-- T-07: el vocabulario «preliminar» es un valor por defecto aplicado por un asistente; provisional, pendiente de confirmación de la persona titular. -->

Esta carpeta publica la forma **preliminar hasta 5.0.0** de lo que Fragua entrega a otras herramientas, como esquemas JSON y una política de compatibilidad. Hasta 5.0.0 la forma puede cambiar: por ejemplo, la 1.1 del estado del ciclo se editó varias veces mientras el paquete estaba sin publicar (ver «Versiones del esquema del estado y lectores»). Spec: `.sdd/especificaciones/2026-10-14-contrato-publico/`.

## Qué esquemas hay

| Archivo | Describe | Versión del artefacto |
|---|---|---|
| `resultado-verificar.schema.json` | Salida de `fragua verificar --json` y el archivo de `--registrar` (este último con el bloque opcional `evidencia`, `$id` 1.1; y el bloque opcional `puertas`, `$id` 1.2: ver `docs/cadena-de-evidencia.md` y `docs/puertas-de-calidad.md`; copia congelada de la 1.2 en `tests/fixtures/contrato/v1.2/`; 1.3: `evidencia.spec.aprobacion` (`verificada`/`declarada`/`sin_dato`) sustituye a `aprobada` y `evidencia.aprobador` puede ser un objeto, copia en `tests/fixtures/contrato/v1.3/`; 1.4: `evidencia.version` 2 con `evidencia.garantia` (G0-G3) y `evidencia.honestidad`, y `registro.garantia`, copia en `tests/fixtures/contrato/v1.4/`; 1.5: `veredicto` admite `no_verificable` y `codigoSalida` el 5, que el código ya emitía, copia en `tests/fixtures/contrato/v1.5/`; 1.6: `veredicto` admite `ocupado` con `codigoSalida` 16, campo opcional `motivoCodigo` (motivo para máquinas, lista abierta) y cada veredicto queda atado a su código con `allOf`/`if`/`then`, copia en `tests/fixtures/contrato/v1.6/`; 1.7: campos opcionales `noComprobado`, `autorPruebas` (`verificado`/`declarado`/`no_se_sabe`) `mutacion.tiempoAgotado` y `garantias` (solo con `--garantias`); un cambio que agota el tiempo deja de contar en `detectadas`, `probadas` y `concluyentes`: cambia el significado de esos números y cabe solo porque el contrato es preliminar hasta 5.0.0; copia en `tests/fixtures/contrato/v1.7/`; 1.8: campos opcionales `evidencia.anfitrion` y `evidencia.ejecutor`, copia en `tests/fixtures/contrato/v1.8/`; 1.9: se declara `rojoVerde`, que el código ya emitía, y un error antes de verificar (opción mal escrita, referencia que no existe, configuración ilegible) sale también en JSON con `motivoCodigo`, copia en `tests/fixtures/contrato/v1.9/`; 1.10: `avisosGraves`, `aceptacion` y, en `rojoVerde.medida`, `valoresFijos` y `sinEjecutar`; un cambio con avisos graves sin aceptar sale como `falla`/1 y antes salía como `pasa`/0 (incompatible, cabe porque el contrato es preliminar hasta 5.0.0), copia en `tests/fixtures/contrato/v1.10/`; 1.11: campo opcional `sinAislar` (`fragua comprobar --sin-aislar`: las pruebas corrieron en el equipo y quién lo autorizó) y `ejemplos`, con `procedencia`, y los motivos `ejemplo_incumplido`, `ejemplo_sin_resultado` y `ejemplos_cambiados`, copia en `tests/fixtures/contrato/v1.11/`) | campo `formato` (entero `1`) |
| `veredicto.schema.json` | Vocabulario del veredicto de verificación y su mapa a otros vocabularios (1.1: añade `no_verificable` → 5; copia en `tests/fixtures/contrato/v1.1/`; 1.2: añade `ocupado` → 16; copia en `tests/fixtures/contrato/v1.2/`) | `$id` |
| `estado-cambio.schema.json` | Dónde está el cambio y el siguiente paso: la salida de `fragua status --json`, lo que pinta el panel (`GET /cambio`) y lo que devuelve la herramienta MCP `estado`. Vista calculada, de solo lectura: no reemplaza a `estado-pipeline`. Los nueve pasos internos se ven como cinco (idea y discovery → Idea; ir, design y spec → Acordar; plan y tasks → Preparar; code → Construir; done → Cerrar). `$id` 1.1: campo opcional `recorrido` (`completo`/`pequeno`); 1.2: `siguiente.accion` puede ser `comprobar_sitio`; 1.3: también `esperar` (otra sesión está trabajando), `retomar` (algo se cortó a medias), `restaurar` (quedan restos de una tarea abortada) y `traer_copia` (lo construido espera en una copia aparte) | campo `schemaVersion` (`"1.0"`) |
| `estado-ciclo.schema.json` | Estado de una tarea del ciclo verificado (puntos de guardado) | campo `schemaVersion` (`"1.0"`) |
| `estado-pipeline.schema.json` | `.sdd/estado.json` real del proyecto | `schemaVersion` opcional (`"1.0"`) |
| `tarea.schema.json` | Tarea normalizada (campo `tarea` del estado del ciclo) | `$id` |
| `tarea-entrada.schema.json` | Tarea de entrada del engine (`{ tareas: [...] }`) | `$id` |
| `tarea-sdd.schema.json` | `.estado-tareas.json` que genera `/sdd.tareas` (`{ tareas: { T001: ... } }`) | `$id` |
| `evento.schema.json` | Una línea de `events.jsonl` (el sobre) | `$id` |
| `tipos-evento.json` | Los tipos de evento, cuáles son contrato y en qué archivo viven | — |

La versión de un esquema es la de su `$id` (`.../contrato/<nombre>/<mayor>.<menor>`). **No** es la del paquete (`package.json`). Hay dos estilos de versión dentro de los artefactos (`formato: 1` entero en el resultado; `schemaVersion: "1.0"` texto en el estado). No se unifican: renombrarlos rompería a los consumidores. Los artefactos nuevos usarán `schemaVersion` con «mayor.menor».

Los esquemas usan un **subconjunto** de JSON Schema: `type`, `properties`, `required`, `additionalProperties`, `items`, `enum`, `const`, `minimum`, `maximum`, `minLength`, `maxLength`, `minItems`, `maxItems`, `pattern`, y desde la 1.6 del resultado `allOf`, `anyOf`, `oneOf`, `not`, `if`, `then` y `else`, más anotaciones (`$schema`, `$id`, `title`, `description`, `default`, `format`, `x-*`). `format` es solo anotación: **no se valida** (`date-time` incluido). El validador propio (`core/contrato/validar.js`, sin dependencias) lanza ante cualquier otra palabra clave. Cualquier validador estándar de JSON Schema 2020-12 también sirve.

`x-interno: true` marca un campo que **no** es contrato.

## Política de compatibilidad

**Un consumidor debe ignorar los campos que no conoce** y los valores nuevos de listas cerradas que no use para decidir.

Cambios **compatibles** (suben la versión *menor*): añadir un campo opcional; añadir un valor a un `enum` de un campo que el consumidor ya debe tratar como abierto; endurecer o ampliar el texto de `avisos`; marcar como interno algo antes no documentado.

Cambios que **rompen** (suben la versión *mayor* y exigen una nota en `CHANGELOG.md`): quitar o renombrar un campo; cambiar un tipo; cambiar el significado de un valor; hacer obligatorio un campo opcional; quitar un valor de un `enum`.

Reglas:

- Cuando se sube la mayor, el lector acepta **la anterior y la nueva** durante al menos una versión menor del paquete; el escritor emite la nueva. Los artefactos ya guardados no se migran en disco.
- Un artefacto con una versión que el lector no conoce se **rechaza** con un mensaje que dice qué versiones entiende; nunca se interpreta «lo mejor posible» (`core/ciclo/estado.js`, `validarEstado`).
- Un esquema ya publicado no cambia sin subir su `$id`: `tests/fixtures/contrato/v1/` guarda la copia congelada y la suite falla si el esquema vigente difiere de ella con el mismo `$id`. Al subir la versión se congela la nueva en una carpeta nueva (`v2/`, ...).
- La suite (`tests/contrato-publico.test.js`) genera artefactos reales con el código y los valida; y comprueba la inversa: toda propiedad opcional declarada la produce alguna muestra real. Un campo nuevo sin declarar, uno quitado o uno renombrado hacen fallar la suite.

## Qué NO se compromete (interno)

- El texto de `motivo`, `avisos` y `salida` de `verificar`; los campos marcados `x-interno` en los esquemas (en `resultado-verificar`: casi todo el detalle de `mutacion` salvo `solicitada`, `archivos`, `probadas`, `detectadas`, `concluyentes`, `puntuacion`, `concluyente`, `veredicto`, `minima`, `sobrevivientes`).
- Del estado del ciclo: `memoria`, `plan`, `contexto`, `implementador`, `turnos`, `stdoutCola`, `stderrCola`, `sospecha`, `huellaSalida`, `descripcion` de la tarea y el detalle de la revisión.
- El `payload` de cada evento (salvo los campos que `tipos-evento.json` lista para un tipo con `contrato: true`) y todos los tipos `ciclo:*`, `integracion:*`, `agent_*`, `runner_*` (internos).
- El orden de las claves, los nombres de archivos y carpetas de `.sdd/motor/`, los textos de los contratos de los agentes.
- **Las salidas de texto** de cualquier orden (colores, tablas). `fragua run` **no tiene `--json`**: no hay salida estructurada que congelar. `fragua status --json` sí (`estado-cambio`); los campos `siguiente.texto` y `siguiente.accion` pueden cambiar o ganar valores.
- El campo `id` de un evento: no es único entre procesos.

## Códigos de salida (sí son contrato)

| Orden | Código | Significado |
|---|---|---|
| `fragua verificar` | 0 | `pasa` |
| | 1 | `falla` (también las pruebas que pasan con avisos graves que una persona no ha aceptado, `motivoCodigo: avisos_graves`; antes 0: incompatible), `sin_pruebas` o uso incorrecto |
| | 4 | `infraestructura`: no hay aislamiento y no se ejecutó nada en tu equipo; con `comprobar --sin-aislar`, no se pudo probar en él (falta un programa o las dependencias) |
| | 5 | `no_verificable`: no hay un lenguaje que se pueda verificar en aislamiento; no se ejecutó nada (incompatible con versiones anteriores, que salían con 1) |
| | 16 | `ocupado`: otra verificación del mismo proyecto está en curso; no se ejecutó nada y se puede repetir al terminar aquella (contrato 1.6; antes salía como `infraestructura`, 4: incompatible, cabe porque el contrato es preliminar hasta 5.0.0) |
| `fragua run` y `fragua resume` | 0 / 1 / 3 / 4 / 5 / 6 / 7 / 8 / 9 / 10 / 11 | ok / fallo / revisión pendiente / sin aislamiento / reservado (era «sin runner» del motor clásico, retirado) / falta la clave del proveedor / configuración del modo no válida / riesgo no declarado / bajada de modo sin aprobar / piso de modelo del modo / el proveedor no admite herramientas (`core/engine-cli.js`, `SALIDA` y `SALIDA_SIN_HERRAMIENTAS`) |
| | 12 | ningún proveedor de modelos configurado |
| | 15 | el proveedor elegido necesita un paquete opcional que no está instalado (hasta el 2026-12-03 salía con 12: incompatible) |
| | 17 | lo firmado cambió y hay que volver a firmar: no se construyó nada |
| `fragua verificar --informe-entrega` | 0: informe generado, la verificación pasó, el registro trae una aprobación comprobable y no se usó el proveedor de pruebas |
| `fragua verificar --informe-entrega` | 1: no permite entregar, o no se generó o no se pudo guardar (hasta el 2026-12-03 salía con 0 siempre que se generara: incompatible) |
| `fragua verificar --informe-entrega` | 4: aquella verificación no se completó por un fallo del entorno |

`codigoSalida` del resultado coincide con el código del proceso.

## Mapa de vocabularios (no se renombra ninguno)

| Concepto | Valores | Dónde |
|---|---|---|
| Veredicto de verificación | `pasa`, `falla`, `sin_pruebas`, `infraestructura`, `no_verificable` (documentado en 1.5 del resultado y 1.1 del veredicto; el código ya lo emitía), `ocupado` (1.6 del resultado y 1.2 del veredicto) | `resultado-verificar.veredicto` |
| Categoría de una ejecución | `pass`, `fail`, `timeout`, `infra_error` | `estado-ciclo.ejecuciones[].categoria` |
| Resultado de la tarea | `en_curso`, `exito`, `revision_pendiente`, `aceptada_por_humano`, `abortada` | `estado-ciclo.resultado` |
| Motivo de revisión | `iteraciones`, `presupuesto`, `infraestructura`, `dependencias`, `salida_invalida`, `exito_sospechoso`, `sin_progreso`, `pruebas_no_fallan`, `pruebas_debiles`, `perfil` (el perfil de un rol no se resuelve o se estrechó al reanudar), `revision_incompleta` (con `revision.modo: exigir`, la revisión automática no se completó), `puerta` (una puerta declarada no pasa, o falta su herramienta: 127), `regresion` (`no_cambiar` inválido, línea base roja o regresión) | `estado-ciclo.revision.motivo` |
| Veredicto de la medición por mutación | `medida`, `cumple_el_minimo`, `bajo_el_minimo`, `no_concluyente` | `resultado-verificar.mutacion.veredicto` |

Aproximación categoría → veredicto: `pass`→`pasa`, `fail`/`timeout`→`falla`, `infra_error`→`infraestructura`. `sin_pruebas` no tiene categoría propia en el ciclo. La categoría describe **una ejecución**; el resultado, **la tarea entera**; el veredicto, **una verificación**: son conceptos distintos. El mapa legible por máquina está en `veredicto.schema.json` (`x-mapa`) y una prueba lo contrasta con el código.

## Eventos: dos archivos y tipos declarados

Hay **dos** archivos `events.jsonl` con el mismo sobre:

- `.sdd/events.jsonl`: `run`, `resume`, la API HTTP, las integraciones y `verificar --registrar`.
- `.sdd/observabilidad/events.jsonl`: `status`, `step`, `state` (`cli/runner.js`).

`pipeline_step_changed` puede estar en cualquiera (la API HTTP escribe en el principal). Los lectores toleran líneas corruptas y tipos desconocidos. `tipos-evento.json` declara cada tipo con `contrato: true|false`. Estaban emitidos y sin declarar en el tipo `EventType` de `core/event-log.js`, y ahora lo están: `ciclo:llamada_huerfana`, `ciclo:consumo_estimado` y `verificar:resultado` (este último lo escribe `core/verificar/registro.js` a mano, con `id` `<ms>-<pid>`). Una prueba exige que todo tipo que el código emite esté en `tipos-evento.json` y en el tipo.

## `estado-pipeline` frente a `core/schemas/estado.schema.json`

El esquema antiguo exige `schemaVersion`; el `.sdd/estado.json` real **no lo tiene** y trae claves que el esquema antiguo no conoce, así que el propio estado del proyecto no lo cumple (nadie lo valida hoy). Decisión con evidencia: **no se toca** el esquema antiguo (su `$id` está publicado) y el contrato describe el archivo real en `estado-pipeline` (`schemaVersion` opcional, sin obligatorios, claves desconocidas admitidas). Una prueba valida el `.sdd/estado.json` del repositorio contra él.

## Versiones del esquema del estado y lectores

- `estado-ciclo` está en 1.5 (campo opcional `notas`: los datos que da la persona con `fragua resume --nota`; copia en `tests/fixtures/contrato/v1.5/`). La 1.4 añadió el campo opcional e interno `memoria` (copia en `tests/fixtures/contrato/v1.4/`). La 1.3 añadió lo de la revisión automática (motivo `revision_incompleta` y campo opcional `revisionAutomatica`; copia en `tests/fixtures/contrato/v1.3/`). Sobre la 1.2: 1.1 se editó varias veces mientras el paquete estaba sin publicar (motivos `perfil`, `puerta`, `regresion`, campos `no_cambiar` y `regresion`); la copia 1.1 congelada es la anterior a `regresion`. `schemaVersion` del estado sigue siendo `"1.0"`: es la versión del formato guardado, no la del esquema.
- Cada `$id` vigente tiene su copia congelada en `tests/fixtures/contrato/v<mayor>.<menor>/` y la suite falla si falta o difiere: subir la versión obliga a congelar la nueva.
- **`revision.motivo` es una lista abierta para terceros**: ignora los valores que no conozcas. El lector de Fragua, en cambio, **falla cerrado**: un punto de guardado con un motivo que su versión no conoce se descarta (CA-003-06). Un Fragua más antiguo no reanuda lo que escribió uno más nuevo con un motivo nuevo.
- La API HTTP (`core/api`) acepta un subconjunto de `tarea-entrada` (`id`, `agente`, `prompt`, `dependencias`, `archivos`, `no_cambiar`, `cubre_cas`); `parte_de_codigo_existente`, `criterioCmd` y `modelo` solo se pueden dar por `--tasks` o por `.estado-tareas.json`.
- El esquema de `no_cambiar` es más laxo que el código: describe una lista de textos; el código exige de 1 a 20 rutas existentes de archivos de prueba con caracteres seguros (`core/ciclo/regresion.js`).

## Ver los esquemas desde la línea de comandos

`fragua esquema` lista los esquemas con su versión; `fragua esquema <nombre>` imprime uno en JSON. Es de solo lectura, usa una lista cerrada de nombres y lee `docs/contrato/` del paquete, no del proyecto.

## Pendiente

- `fragua run --json` no existe; añadirlo es una función nueva con su propia especificación.
- Que `validateArtefacto` y `validarArgumentos` del MCP deleguen en `core/contrato/validar.js` (se deja a otros frentes: tocan `core/mcp/`).
- Lectores con rechazo explícito de versión desconocida para el resultado y los eventos (hoy solo lo hace el estado del ciclo, y su mensaje dice qué versión entiende).
