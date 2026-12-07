# Verificación: el panel no se cae, sirve sus archivos y muestra el proyecto como texto

> Autoevaluación de Claude, 2026-12-05. Sin revisión independiente. La spec sigue en borrador.

| Criterio | Estado | Prueba o nota |
|---|---|---|
| CA-001-01 | Con prueba | `tests/ui-panel-seguro.test.js`, sobre el panel levantado de verdad |
| CA-001-02 | Con prueba, en los casos probados | Tipos inesperados en la actividad y las tareas, anidamiento desmesurado (al pedirlo y al vigilar) y carpeta en lugar de archivo. Un error del propio vigilante de archivos se atiende en el código y no tiene prueba |
| CA-002-01 | Con prueba | En Windows. Comprobado además a mano sobre el paquete empaquetado y desempaquetado: la página y sus módulos responden 200 |
| CA-002-02 | Con prueba | Direcciones con subidas de carpeta y un enlace de directorio de Windows |
| CA-002-03 | Con prueba | La vista llamaba a una función de dibujo inexistente y siempre decía que no había conexión |
| CA-003-01 | Con prueba | Las vistas se ejecutan con un documento mínimo y se revisan etiquetas y atributos escritos. Comprobado una vez a mano en un navegador (abajo) |
| CA-003-02 | Con prueba | Las cabeceras. Que el navegador bloquee con ellas, solo a mano |
| CA-003-03 | Con prueba | Con `tests/ui-servidor-host.test.js` (equipo y origen ajenos) |
| CA-004-01 | Con prueba | Orden real sobre un proyecto con una copia del panel dentro |

## Comprobación a mano (no está en la suite)

2026-12-04, Windows 11: `fragua ui --no-open` sobre un proyecto temporal con contenido hostil, y Edge sin ventana manejado por su protocolo de depuración:

- Página, módulos, hoja de estilos del repositorio y rutas de datos: 200. Dirección mal codificada: 400, y el panel siguió respondiendo. Escritura: 405. Equipo u origen ajeno: 403.
- Se dibujaron el flujo, las tareas, la verificación, la actividad y el detalle de un agente. El contenido hostil se vio como texto; no quedó en el documento ningún atributo manejador ni ninguna imagen, no se abrió ningún diálogo y la página no pidió nada fuera del panel.
- Un cambio del archivo de estado se reflejó en la página sin recargarla.
- Metidos a propósito desde la consola, un manejador en un atributo y un programa escrito en la página no se ejecutaron, y el navegador registró avisos de la política.
- Único aviso durante el uso normal: no hay icono de pestaña (404).

## Pruebas ejecutadas

Un archivo cada vez, en Windows: `ui-panel-seguro` 22 pasan; `ui-servidor-host` 5; `pipeline-spec-activa` 1; `integration` 27; `guardian-modelos-neutrales` 18; `integraciones-aislamiento` 12; `sdk-anthropic-opcional` 14; `cli-ayuda` 8; `un-solo-nombre` 7; `garantias-documentadas` 14; `docs-al-dia` 10; `docs-enlaces-relativos` 2; `docs-sin-afirmaciones-retiradas` 5; `consistencia-cifras` 41; `consistency` 57; `copia-publica` 10; `documentacion-integrada` 5; `entradas-registradas` 4; sin fallos ni omitidas. `npm run typecheck` (no cubre `ui/`), `npm run estilo` y las dos comprobaciones de generados, sin hallazgos de error. La suite completa no se ejecutó aquí.

## Límites

- El panel no tiene autenticación: quien pueda conectarse desde el mismo equipo lee lo que muestra.
- La política de carga sigue admitiendo estilos escritos dentro de la página, porque las vistas los usan.
- Linux, macOS y otros navegadores: sin probar.
- `fragua init --ui` sigue copiando el panel en `.forge-ui/` y el diagnóstico sigue anunciando esa copia, aunque ya no se ejecute.
- La hoja de estilos compartida no va en el paquete: el panel instalado usa solo los colores de la propia página. Es anterior a este cambio y no se corrige aquí.
- Por lectura del código, sin prueba: la cabecera de un agente guardado con fin de línea de Windows no se interpreta en el detalle del agente. Es anterior a este cambio.
