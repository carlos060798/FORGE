# ADR-77: Compactación del historial de turnos por resumen anotado en el diario, y memoria del proyecto en el primer mensaje

> Estado: propuesta  # propuesta | aceptada | obsoleta | reemplazada-por-ADR-XX
> Fecha: 2026-12-05
> Spec relacionada: 2026-12-06-agnosticismo-y-contexto-medible (CA-004, CA-005)
> Enmendada: 2026-12-05 (auditoría, decisión D4 del dueño): la memoria que deja el ciclo es determinista (decisión 5); antes la escribía un modelo barato
> Enmendada: 2026-12-06 (plan de cambios C2-05): techo del primer mensaje con resúmenes sucesivos (decisión 6) y poda del índice (decisión 7)
> Relacionada con: ADR-21 (implementador por turnos), constitución principio IX (reanudación) y tope de gasto
> Autor: Claude, a partir del plan aprobado por el dueño (falta la aceptación del dueño)

## Contexto

En modo por turnos cada turno reenvía la conversación entera: el coste crece con el cuadrado de los turnos y una tarea larga acaba rozando la ventana del modelo. El diario indexa los turnos por posición y exige que, al reanudar, la conversación reproducida sea idéntica. La memoria de `.sdd/memoria/indice.jsonl` se escribía pero no volvía al prompt.

## Decisión

1. Al empezar el turno n, si los bytes del historial superan `motor.compactacion_umbral_bytes` (192 KiB por defecto, el proyecto solo puede bajarlo) y queda algún par que resumir, se pide un resumen **sin herramientas** al nivel `haiku` (con el techo `nivel_maximo` y la degradación por gasto) y se sustituyen los turnos antiguos por ese resumen, pegado al primer mensaje y envuelto como dato no confiable. Se conservan tal cual los últimos `compactacion_conservar_turnos` pares asistente→usuario, así que los roles alternan y ningún resultado queda sin su uso.
2. El resumen se anota en el diario (`turno:<it>:<n>:resumen`) y la decisión de compactar en `turno:<it>:<n>:compactado = { conservar, resumen }`. Al reanudar se aplica la marca en el mismo punto, sin llamar. Un turno ya pagado sin marca no se compacta.
3. Si no hay presupuesto, el resumen falla o sale vacío, no se compacta: se registra `ciclo:compactacion_omitida` y la conversación sigue entera. La decisión depende del tamaño en bytes y del código `ok`, nunca del texto del modelo.
4. Memoria: `guardian/shared/memoria-consulta.js` (puro) filtra el índice por los archivos de la tarea, excluye las vencidas (`vigente_hasta`) y las de más de 90 días, y lo devuelto se recorta a `motor.memoria_max_bytes` (4 KiB, el proyecto solo puede bajarlo). Se añade al primer mensaje **solo en modo turnos**, donde ese mensaje queda en el diario; en modo bloque cambiaría la huella del prompt y se pagaría dos veces.

5. Memoria que deja el ciclo (enmienda del 2026-12-05, decisión D4 del dueño): al cerrar una tarea con éxito, `fragua run` escribe en `.sdd/memoria/indice.jsonl` una entrada por archivo tocado, con `origen: ciclo`, la tarea y un texto **determinista**: «tocado por la tarea <id>: <descripción de la tarea, redactada y recortada a 400 bytes>». No llama a ningún modelo: no hay petición que pagar, el gasto de la sesión no cambia y no se escribe en `.sdd/` texto producido por una llamada del ciclo. Se conservan la escritura confinada al proyecto (sin seguir enlaces, con `O_NOFOLLOW`), el origen `ciclo`, que no se repite para la misma tarea y sesión, y que `memoria_en_prompt: no` la apaga. La entrada solo dice qué archivo tocó qué tarea; no describe qué cambió en él.

6. Techo del primer mensaje (enmienda del 2026-12-06): el primer mensaje se reconstruye en cada compactación como el mensaje original + UN resumen. El resumen anterior no se conserva aparte: va como «Resumen anterior» en la petición del nuevo, que lo integra y lo sustituye. Así, por muchas compactaciones que haya, el primer mensaje no pasa de su tamaño original + 16 KiB (`RESUMEN_MAX_BYTES`) + los marcadores. La información de turnos muy antiguos sobrevive solo si el modelo la mantiene en cada resumen: es una pérdida posible, como con cualquier resumen.
7. Techo del índice (enmienda del 2026-12-06): tras cada entrada nueva, el hook de memoria y el ciclo podan `indice.jsonl` (`podarIndice`, en `guardian/shared/memoria-consulta.js`): fuera las entradas de fecha futura, las vencidas y las de más de 90 días (salvo la más reciente de cada archivo), y después, hasta caber en 2000 entradas y 1 MiB, las más antiguas (primero las que no son la última de su archivo; si hay más archivos que topes, el tope manda). Se escribe a un temporal y se renombra, sin seguir enlaces; si el archivo cambió durante la poda, queda para la siguiente. La poda no la pide ningún agente: no hay orden ni herramienta para ello y el guardián sigue protegiendo el archivo. Sustituye a la rotación a `.1/.2/.3` que se aplicaba al índice.

La compactación y la memoria en el prompt están activas por defecto (decisión del dueño) y se apagan con `compactacion: no` y `memoria_en_prompt: no`.

## Alternativas descartadas

- Resumen por archivo pedido a un modelo barato, dándole solo la descripción de la tarea y las rutas (lo que se hizo primero): el modelo no veía los cambios, así que el texto «qué hace ahora o qué cambió» era inventado, costaba una llamada por tarea y escribía texto de un modelo en `.sdd/`. Sustituido por la decisión 5.
- Entrada con las diferencias reales de cada archivo (leer el cambio y resumirlo): más útil, pero reintroduce una llamada a un modelo o un volcado del cambio en el índice; queda como mejora posible, no decidida.
- Apagar la memoria del ciclo por defecto: evita el problema pero pierde el dato de qué tarea tocó qué archivo, que no cuesta nada guardar.

- Recortar turnos antiguos sin resumen: pierde información sin aviso.
- Clave del diario por huella de la conversación: rompe la reanudación por posición de ADR-21.
- Resumir con el mismo modelo del implementador: más caro sin ventaja medida.

## Consecuencias

- Una llamada extra por compactación, contada en el presupuesto y el libro. Si el historial vuelve a crecer, se compacta otra vez (el nuevo resumen integra el anterior y lo sustituye en el primer mensaje: decisión 6).
- El resumen puede omitir algo útil; el modelo puede volver a leer los archivos.
- El guardián protege `.sdd/memoria/indice.jsonl` y `memoria.db` (y sus auxiliares de SQLite) contra escrituras del agente anfitrión, directas o por terminal, y el movimiento o borrado de la carpeta `.sdd/memoria/`. Las notas en Markdown de esa carpeta siguen siendo editables; el hook de memoria y el ciclo, que son otros procesos, siguen escribiendo.
- Al cerrar una tarea con éxito, `fragua run` deja una entrada determinista por archivo tocado con `origen: ciclo` (decisión 5): sin llamada a un modelo, sin gasto y sin libro ni diario, recortada a 400 bytes y redactada. Su texto es solo «tocado por la tarea…» y la descripción de la tarea; no resume el cambio. Si la escritura falla, la tarea no cambia. Se apaga con `memoria_en_prompt: no`.
- Con `conversar` sin herramientas, ningún adaptador envía una lista vacía (prueba de conformidad).
- Sin verificar con un modelo real: solo con proveedor guionizado.
