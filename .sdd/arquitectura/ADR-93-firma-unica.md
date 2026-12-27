# ADR-93: Una sola firma sobre todo lo que decide qué se construye

> Estado: propuesta (falta la aceptación humana)
> Fecha: 2026-12-09
> Relacionada con: ADR-65, ADR-66; fichas E3-07, E3-10, D2-06 y D2-B8 del plan Fragua 2.0
> Autor: Claude (falta la aceptación del dueño)

## Contexto

La aprobación cubría el texto de la especificación y, solo con las pruebas en el equipo, las tareas, la configuración y las
órdenes de prueba. Con Docker se podía construir sobre un plan, un proveedor, un tope o una constitución distintos de los
que la persona leyó.

## Decisión

La misma línea firmada lleva un campo `ejecucion.firma`: plan, constitución, archivos de diseño, proveedor de modelos,
tope de gasto y aislamiento. Quien va a construir compara lo firmado con lo que hay (también con Docker) y se detiene
nombrando lo que cambió y la orden para volver a firmar. Cerrar compara especificación, plan, constitución y diseño.

Compatibilidad: una aprobación sin `ejecucion.firma` se lee y se comporta como antes. El formato del registro no cambia
de versión. La decisión de tecnología (E4-03) entrará como un campo más de la firma.

## Alternativas consideradas

- Exigir la firma única también a las aprobaciones antiguas: rompe a quien usa la beta.
- Comparar con Docker también la orden y los guiones de prueba: en un proyecto nuevo los crea el propio ciclo y obligaría
  a firmar a mitad; en el contenedor no protegen el equipo.

## Consecuencias

- Hay que firmar de nuevo cuando ya existen el plan y las tareas. `/forge` todavía no se detiene ahí con un resumen (E3-08).
- Firmar en una terminal sin proveedor fijado y construir con uno obliga a firmar otra vez.
- `--force` no salta la firma única.

## Límites

Los de ADR-66. Además no se comparan la dirección del servidor del proveedor fijada por variables de entorno ni el
presupuesto extra concedido al reanudar.
