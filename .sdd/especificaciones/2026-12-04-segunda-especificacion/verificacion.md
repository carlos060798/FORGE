# Verificación: después de la primera especificación se puede empezar otra, con las mismas guardas

> Autoevaluación de Claude, 2026-12-05. Sin revisión independiente. La spec sigue en borrador.

## Fallos reproducidos antes de corregir (Windows 11, prueba en rojo, proyectos temporales)

- Con la etapa en `plan`, `tasks`, `code` o `done` y otra especificación activa, `fragua step plan` respondía «transición inválida» y proponía forzar algo que forzar no arreglaba.
- `fragua reset --force` dejaba la etapa en `idea` y borraba el camino: después de registrar la especificación con `/sdd.especificar`, `fragua step plan` seguía sin poder avanzar.
- `fragua run` en la etapa `done` respondía que el ciclo solo corre en `code` y proponía `fragua step code`, que tampoco existía desde `done`.
- El recorrido por las órdenes se detenía en la segunda especificación: la orden de planificar recibía «transición inválida: tasks → plan».
- Con la lectura del código (sin ejecutarlo): el motor daba por hechas en la segunda especificación las tareas que se llamaban igual que las de la primera.

Con las pruebas nuevas escritas antes de corregir fallaban 19 de las 20 de `tests/segunda-especificacion.test.js` y el caso de la segunda especificación de `tests/recorrido-por-comandos.test.js`.

## Criterios

| Criterio | Estado | Prueba o nota |
|---|---|---|
| CA-001-01 | Con prueba | Desde `plan`, `tasks`, `code` y `done`; con la anotación de la etapa y, sin ella, con la ruta del plan |
| CA-001-02 | Con prueba | La aprobación de la anterior no basta; una aprobación de la nueva que ya no es vigente tampoco |
| CA-001-03 | Con prueba | Con la misma especificación, solo `--force --motivo`, que queda en `avances_forzados` |
| CA-001-04 | Con prueba | `step` a otro paso, `fragua run` y `fragua resume` con el proveedor de pruebas (no se llama a ningún modelo), `status` y `validate` |
| CA-002-01 | Con prueba | Se retiran `plan_activo`, `plan_aprobado` y `tareas_generadas` |
| CA-002-02 | Con prueba | Constancias de la anterior (de otra especificación y anteriores al ciclo) y el plan escrito para la anterior |
| CA-002-03 | Con prueba | Sucesos del motor y lista común cerrada con la anterior; el ciclo real ejecuta `T1` en la segunda aunque la primera tuviera la misma |
| CA-003-01 | Con prueba | Tras `reset`, `fase_actual: especificacion` y la aprobación permiten planificar; una fase posterior anotada no cuenta |
| CA-003-02 | Con prueba | Desde `idea`, `step done` no propone `--force` |
| CA-003-03 | Con prueba | `status` en `done` dice cómo empezar otra |
| CA-004-01 | Con prueba | `tests/recorrido-por-comandos.test.js`: las mismas órdenes con una segunda especificación, con el guardián real |
| CA-004-02 | Con prueba, en parte | Primera y segunda especificación con `fragua run` en el equipo y el proveedor de pruebas; con Docker real y un modelo real, sin probar |

## Límites

- `spec_del_ciclo` y `ciclo_desde` son campos de `.sdd/estado.json`: quien pueda escribirlos puede quitarlos, y entonces no se detecta que la etapa es de otra especificación. El guardián no los protege (no se tocó `guardian/`). La aprobación firmada y la evidencia siguen siendo de cada especificación y no dependen de ellos, pero el plan aprobado en la conversación y las tareas cerradas con la anterior sí.
- El proyecto tiene una sola etapa: no se llevan dos especificaciones a la vez, y volver a una anterior abre su ciclo otra vez. Su `plan.md`, su aprobación vigente y su lista de tareas son archivos suyos y se respetan como están: una lista con todo `completada` cierra las tareas.
- La lista común `.sdd/estado-tareas.json` no distingue especificaciones. Si la activa tiene lista propia, esa manda para ejecutar; las tareas de la común que la propia no trae solo impiden cerrar si ni la lista ni todo el historial del motor las cerró. Un identificador de la común que coincida con uno de la anterior se da por cerrado.
- Lo que el motor anotó se separa por el momento en que empezó el ciclo, no por especificación: los sucesos no la llevan.
- Cambiar el texto de una especificación ya recorrida y volver a planificarla es una salida forzada, no una orden normal.
- Tras `fragua reset`, la etapa pasa a `spec` desde `idea` sin pasar por la IR y el diseño cuando la orden de especificar anota `fase_actual`. Es lo que ya ocurría en un proyecto que nunca anotó `pipeline_step`; `spec → plan` sigue pidiendo la aprobación firmada.
- Windows 11, Node 24.20.0 (según las ejecuciones de esta rama); no probado en Linux o macOS, con Docker ni con un modelo real.

## Pruebas ejecutadas (Windows 11, concurrencia 1)

| Qué | Resultado |
|---|---|
| `tests/segunda-especificacion.test.js` (22 pruebas), `tests/recorrido-usuario-nuevo.test.js` y `tests/tope-duro-comun.test.js` | 75 pasan, 0 fallan |
| Máquina de estados, órdenes de estado, configuración, aprobación verificable, orquestador, flujo de extremo a extremo, camino ligero y saneamiento (8 archivos) | 189 pasan, 0 fallan |
| Pasos con guardas, recorrido de usuario nuevo, instalación que bloquea, demostración, tope duro, flujo del ciclo y hallazgos del ciclo (7 archivos) | 186: 181 pasan, 3 omitidas (piden Docker real), 2 fallaban por mi cambio (un ejemplo de motivo demasiado corto en la documentación y un orquestador de prueba sin almacén de estado); corregidos y vueltos a ejecutar: pasan |
| Documentos, garantías, cifras, textos de la beta, instalación de órdenes y de anfitrión, skills y recorrido por órdenes (11 archivos) | 239 pasan, 0 fallan |
| Ejecución de `fragua run`, contrato público, criterios, rojo obligatorio, puertas, runner, proveedores, regresión, pruebas en el equipo, panel, integraciones y API (15 archivos) | 306 pasan, 0 fallan |
| `npm run typecheck`, `npm run estilo`, generadores con `--verificar` | sin hallazgos |
| `npm run emular` | 26 instalaciones, 0 con fallo |

No se ejecutó la suite completa, ni nada en Linux o macOS, ni con Docker, ni con un modelo real.
