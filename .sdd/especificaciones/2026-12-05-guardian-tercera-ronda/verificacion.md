# Verificación: tercera ronda del guardián

> **Autoevaluación de Claude, sin revisión independiente.** Fecha: 2026-12-05 · Spec en **borrador**, sin aprobar · Rama `trabajo/f1-guardian-3`
> Prueba: `tests/guardian-tercera-ronda.test.js` (22). Las órdenes de las pruebas se entregan al guardián como texto: ninguna se ejecuta.
> **Corrección posterior (2026-12-05):** una revisión independiente halló que esta ronda dejaba pasar órdenes que antes se detenían y añadía un falso positivo; lo corrige la spec `2026-12-05-guardian-cuarta-ronda`. La medición de «ninguno deja de detenerse» de más abajo solo cubría los bloques de la metodología y la documentación.
> En rojo antes del código, con sus commits: 14 de 22 fallaban (el resto eran controles legítimos); después se añadió un caso a CA-006-01, que falló por su cuenta antes de corregirlo.

## Criterio a criterio

| Criterio | Estado | Prueba o motivo |
|---|---|---|
| CA-001-01 PowerShell: bucles, selecciones, errores e índices | Hecho para las formas probadas | «CA-001-01». Una asignación metida dentro de la cabecera de un recorrido sigue pasando |
| CA-001-02 las formas corrientes siguen pasando | Hecho para la lista | «CA-001-02» |
| CA-002-01 la orden entregada a otro programa | Hecho para `Start-Process` (y sus alias), `npx` y `npm exec` | «CA-002-01». Otros gestores de paquetes con modo de ejecutar texto: **no** |
| CA-002-02 abrir programas y opciones propias | Hecho para la lista | «CA-002-02» |
| CA-003-01 forzar con el paquete nombrado aparte | Hecho para las formas probadas | «CA-003-01». Las formas indirectas siguen declaradas en C-18 |
| CA-004-01 texto literal que llega a una terminal | Hecho **en parte** | «CA-004-01». De un grupo solo se juzga la última orden; no se juzga el texto transformado por un filtro, un documento en línea dentro de una sustitución ni lo guardado antes en una variable o un archivo |
| CA-004-02 usos corrientes de esas formas | Hecho para la lista | «CA-004-02» |
| CA-005-01 enviar o leer un secreto | Hecho **en parte**: las formas de la lista | «CA-005-01». No se sigue un secreto guardado en una variable o recibido como elemento de un recorrido; los clientes de transferencia interactivos no se leen. Que cada programa acepte cada forma se toma de su documentación: **no se ejecutó ninguno** |
| CA-005-02 las mismas formas con archivos corrientes | Hecho para la lista | «CA-005-02» |
| CA-006-01 variables de las integraciones | Hecho para las formas probadas | «CA-006-01». Vaciar el entorno entero para una orden **no** se detecta |
| CA-006-02 apagar, leer y quitar permisos | Hecho para la lista | «CA-006-02» |
| CA-007-01 `revision:` donde no se lee | Hecho para `motor:` y para un modo de revisión bajo otra sección | «CA-007». Una sección ajena a `motor:` escrita entre llaves en su misma línea sigue pasando; otras erratas (`review:`) tampoco avisan |
| CA-007-02 datos propios con ese nombre | Hecho para la lista | «CA-007» |
| CA-008-01 trabajo normal | Hecho para la lista | «CA-008-01»; medición de abajo |

## Cifras

Ejecutadas el 2026-12-05 en Windows 11, por lotes y con `--test-concurrency=1`, sin Docker y **sin la suite completa**:

| Lote | Pruebas | Pasan | Fallan | Omitidas | Pendientes (`test.todo`) |
|---|---|---|---|---|---|
| Esta prueba, segunda ronda, escapes, reglas, bloques de órdenes y cierre C07 | 243 | 243 | 0 | 0 | 0 |
| Cierres y auditorías del guardián, comillas, contrato, endurecido y exfiltración | 125 | 123 | 0 | 0 | 2 |
| Hook, enlaces, identidad, límites, orden anclada, protección, rutas, solo lectura y direcciones | 165 | 161 | 0 | 0 | 4 |
| Hook previo, modelos, Windows, carpeta, MCP y matriz de anfitriones | 266 | 266 | 0 | 0 | 0 |
| CLI del guardián, guardián autónomo, su instalación y diagnóstico, Antigravity | 148 | 147 | 0 | 1 | 0 |
| Hooks, plugins y adaptadores de otras herramientas | 235 | 235 | 0 | 0 | 0 |
| Configuración, órdenes de configuración, puertas y rendimiento (antes del último cambio, que no toca esos archivos) | 285 | 285 | 0 | 0 | 0 |
| Casos de evaluación del guardián, esta prueba y configuración (repite parte de las filas anteriores) | 352 | 352 | 0 | 0 | 0 |

Sobre el código final: `npm run typecheck` sin errores, `npm run typecheck:estricto` («nada empeora») y `npm run estilo` sin hallazgos. Documentos, garantías, cifras y enlaces: ver la fila siguiente.

| Lote de documentos | Pruebas | Pasan | Fallan |
|---|---|---|---|
| Garantías, documentos al día, cifras, enlaces, referencia de la CLI, documentación del sitio y adaptación de garantías | 105 | 103 | 2 |

Las dos que fallan son de `tests/adaptacion-garantias.test.js`: `skills/memory-compactor/SKILL.md` cita una vez menos `agent-memory.js` y la lista y la línea base no se actualizaron. Esta rama no toca ni ese archivo ni la prueba ni la línea base (sin diferencias con su punto de partida, `8187d1a`); no se corrigió aquí.

## Comprobaciones aparte

- Los casos de la revisión se entregaron como texto al hook, con proyecto y carpeta personal temporales: los 58 de los seis primeros grupos se detienen. De 57 órdenes corrientes pasan 56; la otra (copiar un archivo de secretos a otro nombre con `rsync`) ya la detenía la regla de escritura de la versión anterior.
- Bloques de terminal de la metodología y de la documentación, comparados con las reglas de la rama de partida: ninguno pasa a detenerse y ninguno deja de detenerse.
- Un sondeo propio de variantes cercanas halló formas que siguen pasando; están descritas en `docs/PROBLEMAS-CONOCIDOS.md` (GU-1 y GU-6).

## Fuera de alcance (sigue abierto)

- Texto que llega a una terminal transformado, guardado antes en una variable o un archivo, desde las órdenes de un grupo anteriores a la última o desde un documento en línea dentro de una sustitución.
- Un secreto guardado en una variable o recibido como elemento de un recorrido; los clientes de transferencia interactivos.
- El texto que ejecutan gestores de paquetes distintos de `npx` y `npm exec`.
- Vaciar el entorno entero para una orden.
- `fragua verificar --registrar` y las formas indirectas de forzar (C-18).
- Falsos positivos anteriores a esta ronda que la revisión anotó y no se pidió corregir (GU-4).
- Nada se probó dentro de ninguna herramienta de código, ni en Linux o macOS.
