# Verificación: lo que se publica no depende de lo que no se publica

> Estado: verificación sin aprobar. La spec sigue en borrador. Escrita por quien implementó; **no es una revisión independiente**.
> Equipo: Windows 11, Node 24.20. Rama `trabajo/cierre-publico`. Archivos de prueba lanzados de uno en uno; la suite completa no se corrió.

| Criterio | Estado | Evidencia |
|---|---|---|
| CA-001-01 una sola lista | **Tiene prueba** | `tests/copia-publica.test.js` |
| CA-001-02 lo publicable no enlaza lo listado | **Tiene prueba** | Mismo archivo, sobre todos los `.md` del árbol, con prueba de la prueba |
| CA-001-03 la orden prepara la copia sin tocar nada ni enviar | **Tiene prueba** | Mismo archivo, sobre un repositorio temporal. Que no envíe se comprueba leyendo el guion: no contiene ninguna orden de envío |
| CA-001-04 se niega si hay un enlace a lo listado | **Tiene prueba** | Mismo archivo |
| CA-001-05 se exige en el proyecto completo y se omite con motivo en la copia | **Tiene prueba** | Mismo archivo; `tests/documentacion-integrada.test.js`, `tests/retiro-sqlite-wasm.test.js`, `tests/evals/arnes-evals.test.js` |
| CA-001-06 el índice nombra los análisis internos sin enlazarlos | **Tiene prueba** | `tests/documentacion-integrada.test.js` |
| CA-002-01 sin enlaces rotos dentro del paquete | **Tiene prueba** | `tests/paquete-enlaces.test.js`, sobre la lista que calcula el empaquetador. Antes: 72 enlaces. El archivo de instrucciones del repositorio sale del paquete: sus enlaces tienen que ser locales (`tests/agents-md.test.js`) y apuntan a lo que no viaja |
| CA-002-02 el paquete no lleva lo interno | **Tiene prueba** | Mismo archivo |
| CA-002-03 las direcciones del repositorio apuntan a archivos que existen y se publican | **Tiene prueba** | Mismo archivo: contra el árbol local |

## Comprobación sobre una copia real

El 2026-12-03 se generó una copia a continuación de `061bb1d` (no se envió), se extrajo en una carpeta temporal y se lanzaron allí de uno en uno 23 archivos de pruebas de documentación, empaquetado y evals. Todos pasaron, con dos omisiones con motivo y 14 tareas de evals cuyo informe de origen no se comprueba. La única excepción fue `tests/docs-al-dia.test.js`, que fallaba hasta añadir la fila de esta spec al índice (con la fila, 10 de 10).

## No verificado

- La suite completa dentro de la copia, y la copia en Linux o en la integración continua.
- Que las direcciones del repositorio respondan: dependen de que la rama principal pública tenga ya este contenido.
- Los enlaces a anclas y a sitios de terceros.
- Que la lista nombre todo lo que el dueño considera interno: `.sdd/`, `docs/informes/` (salvo el plan maestro) y `docs/investigacion/` siguen yendo a la copia pública, como en la anterior.
