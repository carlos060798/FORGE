# Verificación: segunda ronda del guardián (asignaciones y bloques, envíos de archivos, otras formas que pasaban y forzar desde un agente)

> **Autoevaluación de Claude, sin revisión independiente.** Fecha: 2026-12-05 · Spec en **borrador**, sin aprobar · Rama `trabajo/f1-guardian`
> Prueba: `tests/guardian-segunda-ronda.test.js` (61). Las órdenes de las pruebas se entregan al guardián como texto: ninguna se ejecuta.
> En rojo antes del código, en tres tandas con su commit: 29 de 37 fallaban (PowerShell y envíos con `curl`); 11 de 57 (otras formas, publicaciones, adaptadores y trabajo normal); 3 de 61 (forzar). El resto de cada tanda eran controles legítimos o casos ya cerrados.

## Criterio a criterio

| Criterio | Estado | Prueba o motivo |
|---|---|---|
| CA-001-01 PowerShell detrás de una asignación o dentro de un bloque | Hecho para las formas probadas | «CA-001-01»: controles por cada envoltorio, por la función y por el guardián. No es la gramática completa de PowerShell |
| CA-001-02 PowerShell cotidiano sigue pasando | Hecho para la lista | «CA-001-02» |
| CA-001-03 listas y recorridos | Hecho para las formas probadas | «CA-001-03 y CA-001-04». Un recorrido que no se puede acotar se detiene |
| CA-001-04 importar secretos, formatear o vaciar | Hecho para los verbos de la lista | «CA-001-03 y CA-001-04» |
| CA-002-01 archivos que envía `curl` | Hecho para las opciones probadas | «CA-002-01» |
| CA-003-01 orden con `-c` y texto literal por tubería | Hecho para texto literal | «CA-003-01». De un origen no literal no se juzga |
| CA-003-02 entrada redirigida y lectores | Hecho para la lista | «CA-003-02» |
| CA-003-03 envoltorios, sustituciones y variables de la unidad | Hecho para la lista | «CA-003-03» |
| CA-003-04 sincronizar, mover y añadir a la fuerza | Hecho | «CA-003-04» |
| CA-004-01 escritores con salida nombrada | Hecho para los programas de la lista | «CA-004-01» |
| CA-004-02 restaurar el proyecto entero | Hecho | «CA-004-02» |
| CA-005-01 publicaciones externas | Hecho para las formas reconocidas | «CA-005-01», también por el guardián. **No probado con integraciones reales** |
| CA-006-01 varias claves de ruta | Hecho | «CA-006-01», sobre eventos construidos. **No probado dentro de ninguna herramienta** |
| CA-007-01 trabajo normal | Hecho para la lista, con dos excepciones | «CA-007-01». Siguen deteniéndose las dos de «Falsos positivos» |
| CA-007-02 ejemplos de la documentación y la metodología | Dos ejemplos dejan de pasar, anotados aquí | Medición de abajo |
| CA-008-01 forzar desde un agente | Hecho para las formas reconocidas | «CA-008-01», también por el guardián. Sustituye, donde el guardián actúa, lo que decía la spec `2026-12-05-segunda-ronda-configuracion-y-forzados` (CA-003-02) sobre que lo puede pedir un agente; las órdenes de Fragua no cambian y su prueba sigue en verde |

## Cifras

Ejecutadas el 2026-12-05 en Windows 11, por lotes y con `--test-concurrency=1`, sin Docker y **sin la suite completa**:

| Lote | Pruebas | Pasan | Fallan | Omitidas | Pendientes (`test.todo`) |
|---|---|---|---|---|---|
| Esta prueba, contrato del guardián, escapes, hook, reglas, comillas y casos de evaluación | 380 | 380 | 0 | 0 | 0 |
| Cierres y auditorías del guardián, exfiltración, endurecido, Windows y protección | 336 | 334 | 0 | 0 | 2 |
| Resto de `tests/guardian-*` por anfitrión, rutas, identidad, límites y MCP | 201 | 197 | 0 | 0 | 4 |
| Anfitriones, extensión de opencode, hooks, plugin y guardián autónomo | 258 | 257 | 0 | 1 | 0 |
| Orden anclada, instalación y diagnóstico del guardián autónomo | 57 | 57 | 0 | 0 | 0 |
| Documentos, cifras, garantías, enlaces, sitio, referencia de la CLI y la ronda de configuración | 229 | 229 | 0 | 0 | 0 |

`npm run typecheck`, `npm run estilo`, `generar-skills --verificar` y `generar-anfitriones --verificar`: sin errores. `npm run emular`: 26 instalaciones emuladas, 0 comprobaciones con fallo; no sustituye la prueba dentro de cada herramienta.

Los lotes de la tabla corrieron antes de traer el último trabajo de la rama de la beta (`bdebaf6`; conflictos solo en dos documentos). Sobre el árbol ya fusionado se repitieron: documentos, evaluación del guardián, la ronda de configuración y esta prueba (352 de 352), el recorrido de usuario nuevo (34 de 34), `typecheck`, `estilo`, los dos generadores y la emulación, todo sin fallos. El resto no se repitió sobre la fusión.

`tests/evals/casos-guardian.json` pasa de 96 a 107 casos.

## Falsos positivos medidos

Bloques de terminal de `commands/`, `agents/`, `skills/` y `anfitriones/` (420 bloques, 2605 unidades entre bloques enteros y líneas), evaluados con las reglas de la rama de la beta (`2079f06`) y con las nuevas: **ninguna unidad detenida ni antes ni después**.

Ejemplos de la documentación y de los archivos Markdown de la raíz (141 archivos, 131 bloques, 448 unidades, tras fusionar la rama de la beta en `bdebaf6`): 10 detenidas antes y 12 ahora. Las dos nuevas son el ejemplo `fragua reset --force` de `docs/referencia-cli.md` (como bloque y como línea), deliberadas: forzar lo pide la persona en su terminal. Ninguna deja de detenerse. La medición es de las reglas de terminal sobre esos textos; no dice nada de lo que escriba un agente en una sesión real.

Los casos medidos por la revisión: siguen deteniéndose dos, escribir con un here-doc un archivo cuyo texto contiene una orden de borrado (lo hace una segunda comprobación sobre la orden entera) y crear `.env` copiando una plantilla (escribir `.env` está protegido a propósito). Posible y sin medir: una orden de otro proyecto llamada `forge`, o con su programa en `cli/index.js`, con `step`, `reset`, `run` o `resume` y `--force`.

## Límites

- El guardián lee texto. No sigue valores de variables, funciones, alias, programas guardados en un archivo ni texto generado al ejecutarse; no juzga lo que llega por una tubería desde un origen no literal.
- No se juzgan parches, `git stash`, cambiar de rama, tareas programadas ni la escritura de `.npmrc`. Comprobado el 2026-12-05 entregando como texto al guardián 19 órdenes de los límites declarados: todas pasan.
- Forzar: no se detiene de forma indirecta, ni `fragua verificar --registrar`, ni en herramientas sin hooks. Las órdenes de Fragua siguen sin exigir una persona.
- Publicaciones: sin hooks, o de forma indirecta, la aprobación no distingue quién teclea. Se decidió detenerlo en el guardián y no exigir terminal en la orden (spec, sección 4).
- Solo probado en Windows. La extensión de opencode y los demás adaptadores se probaron sin las herramientas. Ninguna sesión real con un agente.
- Los proyectos instalados no reciben las reglas hasta `fragua update`.
