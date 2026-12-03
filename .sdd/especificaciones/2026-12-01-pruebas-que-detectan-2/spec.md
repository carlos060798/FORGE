# Especificación: Pruebas que detectan (segunda ronda)

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-01
> Origen: barrido de mutaciones V2 del 2026-12-01 (54 mutaciones, 68,5 % detectadas; objetivo ≥ 90 %). Continúa la spec `2026-11-29-pruebas-que-detectan`.

## 1. Contexto

El barrido V2 aplicó mutaciones de una línea a código de control y midió cuáles detectaba la suite. Sobrevivieron 17. Esta ronda cubre solo las que no están en los archivos del guardián (`claude-hooks/pre-tool-guard.js`, `core/evidencia/guardian-reglas.js`, `core/instalacion/guardian-autonomo.js`), que otra rama modifica y renombra.

## 2. Alcance

Solo pruebas nuevas, y el cambio mínimo de código si una prueba destapa un defecto real. No se debilita ninguna prueba existente ni se suben tiempos límite.

## 3. Criterios de aceptación

- **CA-001-01** (interruptor de circuito por agente): el estado medio abierto tiene prueba con reloj simulado: un circuito abierto sigue negando antes del tiempo de espera y deja pasar una llamada de prueba después; un circuito medio abierto deja pasar; un éxito lo cierra y un fallo lo reabre; un circuito abierto sin marca de apertura no se reabre solo.
- **CA-002-01** (máquina de estados, caminos felices): cada guard con condición (`ir → design`, `design → spec`, `plan → tasks`, `discovery → ir`, `spec → plan`) tiene prueba de que la transición PASA cuando la condición se cumple y de que se rechaza cuando no; el paso queda registrado.
- **CA-002-02** (transiciones disponibles): para cada paso del pipeline hay una prueba que fija las salidas esperadas (`availableTransitions`) y los errores de guard del paso actual (`validateCurrentStep`), y que no se mezclan con los de otros pasos.
- **CA-003-01** (enlaces a carpetas del sitio): un enlace a una carpeta con y sin barra final se comprueba igual; es correcto si la carpeta tiene `index.html` y es un error si no la tiene; un nombre que parece archivo no se trata como carpeta.
- **CA-003-02** (opciones de `comprobar-sitio`): `--registrar` y `--exigir-revision` se rechazan por separado, y juntas, con un modo distinto de comprobar (`--copia`, `--pruebas-manuales`, `--marcar`, `--declarar`); con el modo de comprobar se aceptan.
- **CA-004-01** (política de destinos): la política pasada por opciones manda sobre la del entorno, aunque la del entorno permita más o menos; sin opción manda la del entorno.

## 4. Fuera de alcance

Los mutantes de los archivos del guardián, los mutantes equivalentes (`niveles.js:55`, `sitio/copia.js:36`, `sello-guardian.js:50`) y las referencias de línea de los documentos.

## 5. Qué NO se puede probar

Que una mutación distinta de las listadas esté cubierta; el barrido se repite fuera de esta ronda.
