# Verificación: cuarta ronda del guardián

> **Autoevaluación de Claude, sin revisión independiente de estas correcciones.** Fecha: 2026-12-05 · Spec en **borrador**, sin aprobar · Rama `trabajo/f1-guardian-4`
> Prueba: `tests/guardian-cuarta-ronda.test.js` (16). Las órdenes se entregan al guardián como texto: ninguna se ejecuta.
> En rojo antes del código, con sus commits: 11 de 16 fallaban; después se añadieron casos a CA-002-01 (rutas que llegan por otro lado, hallados al comparar con el punto de partida), que fallaban antes de corregirlos.

## Criterio a criterio

| Criterio | Estado | Prueba o motivo |
|---|---|---|
| CA-001-01 borrar lo que entrega un grupo | Hecho para el borrado sin destino | «CA-001-01», también por el guardián. Un bloque que borra elemento a elemento sigue mirando solo la última orden (pasaba ya antes de la tercera ronda) |
| CA-001-02 un recorrido acotado sigue pasando | Hecho sin paréntesis | «CA-001-02». Entre paréntesis se vuelve a detener, como antes de la tercera ronda |
| CA-002-01 añadir a la fuerza «todo» de otra forma | Hecho para las formas probadas | «CA-002-01», también por el guardián |
| CA-002-02 rutas concretas | Hecho | «CA-002-02» |
| CA-003-01 y CA-003-02 copiar a otro equipo | Hecho para las opciones de la lista | «CA-003-01», «CA-003-02». No se ejecutó `rsync` |
| CA-004-01 texto a una terminal | Hecho para las formas probadas | «CA-004-01». Siguen pasando otras redirecciones y otras palabras delante |
| CA-004-02 leer o enviar un secreto | Hecho para las formas probadas | «CA-004-02». Que cada programa acepte las formas abreviadas **no se comprobó** |
| CA-004-03 quitar el apagado | Hecho para las órdenes de la lista | «CA-004-03». Vaciar el entorno entero no se detecta |
| CA-004-04 opciones del ejecutor | Hecho para carpeta, espacio de trabajo y paquete | «CA-004-04» |
| CA-004-05 usos corrientes | Hecho para la lista | «CA-004-05» |
| CA-005-01 sin regresiones | Comprobado sobre el conjunto de abajo, **no** sobre todas las órdenes posibles | Comparación de abajo |

## Comparación con el punto anterior a la tercera ronda (`8187d1a`)

Un guion fuera del repositorio evaluó con las reglas de `8187d1a` y con las de esta rama 24911 textos: todos los literales de las pruebas y casos de evaluación (los actuales y los de `8187d1a`), los tramos de código de los informes privados de revisión y familias generadas alrededor de lo cambiado (grupos delante de un borrado, formas de añadir a la fuerza y de copiar a otro equipo), con y sin la forma de medir rutas del guardián y en cuatro lecturas.

- Detenidos por `8187d1a`: 1453. Dejan de detenerse 13, todos la relajación buscada y documentada: añadir a la fuerza con «todo» sobre rutas concretas (`dist`, `src`, un archivo).
- La primera pasada halló además tres formas en las que las rutas llegaban por otro lado; se corrigieron.
- Pasan a detenerse 125; ninguno es un texto que ya estuviera en las pruebas de `8187d1a`.
- Frente a la tercera ronda (`f6e56c4`), con el código final, solo dejan de detenerse las copias a otro equipo de CA-003-01.
- Bloques de terminal de la metodología y la documentación frente a `8187d1a`: ninguno pasa a detenerse ni deja de detenerse.
- Por el hook, con proyecto y carpeta personal temporales: 42 casos (los de la revisión y dos añadidos aquí: los borrados, los añadidos forzados y las variantes se detienen; las copias a otro equipo pasan) y 33 órdenes corrientes, sin desviaciones. De la revisión, vaciar el entorno no está en esos casos: sigue abierto.

## Cifras

Ejecutadas el 2026-12-05 en Windows 11, por lotes y con `--test-concurrency=1`, sin Docker y **sin la suite completa**:

| Lote | Pruebas | Pasan | Fallan | Omitidas | Pendientes (`test.todo`) |
|---|---|---|---|---|---|
| Rondas segunda a cuarta, escapes, reglas, bloques de órdenes y cierre C07 | 259 | 259 | 0 | 0 | 0 |
| Cierres y auditorías del guardián, comillas, contrato, endurecido y exfiltración | 125 | 123 | 0 | 0 | 2 |
| Hook, enlaces, identidad, límites, orden anclada, protección, rutas, solo lectura y direcciones | 165 | 161 | 0 | 0 | 4 |
| Hook previo, modelos, Windows, carpeta, MCP, matriz de anfitriones, casos de evaluación y rendimiento | 379 | 379 | 0 | 0 | 0 |
| CLI del guardián, guardián autónomo y Antigravity | 116 | 115 | 0 | 1 | 0 |
| Instalación y diagnóstico del guardián autónomo | 32 | 32 | 0 | 0 | 0 |
| Hooks, plugins y adaptadores de otras herramientas | 235 | 235 | 0 | 0 | 0 |

`npm run typecheck` sin errores, `npm run typecheck:estricto` («nada empeora») y `npm run estilo` sin hallazgos.

Documentos, garantías, cifras, enlaces, referencia de la CLI, documentación del sitio y adaptación de garantías: 106 pruebas, 106 pasan.

## Fuera de alcance (sigue abierto)

- Borrar elemento a elemento con un bloque lo que entrega un grupo cuya última orden está acotada; mover lo que entrega un recorrido.
- Texto que llega a una terminal desde un grupo con otras redirecciones, desde órdenes del grupo anteriores a la última o desde una sustitución de proceso con otras palabras delante.
- Un secreto leído desde un bloque que recibe cada elemento, o guardado en una variable.
- Vaciar el entorno entero para una orden; opciones de `npx` con valor distintas de las reconocidas.
- Nada se probó dentro de ninguna herramienta de código, ni en Linux o macOS.
