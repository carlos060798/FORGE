# ADR-102: Un defecto se cierra con un documento y una firma, y lo que rige hoy se compone de lo cerrado

> Estado: propuesta (falta la aceptación humana)
> Fecha: 2026-12-30
> Relacionada con: especificación `2026-12-30-defectos-y-lo-vigente`; Principios I, II y VII de la constitución
> Autor: Claude. Describe lo que el código ya hace.

## Contexto

Arreglar un fallo pequeño pedía especificación, plan y tareas, como construir algo nuevo. Y con varias especificaciones terminadas
nadie podía decir qué hace hoy el sistema sin leerlas todas.

## Decisión

1. Un defecto tiene su especificación, en forma corta: qué pasa, qué debería pasar y desde qué commit se compara. La escribe
   `fragua defecto nuevo`. No lleva plan ni tareas.
2. Solo se cierra con el examen de `fragua comprobar` superado: una prueba falla sin el arreglo y pasa con él. Mismos veredictos,
   mismos avisos graves, misma persona que los acepta.
3. La firma es la de siempre (terminal, código y registro). Puede llegar al final, cuando ya hay arreglo y pruebas que mirar.
   No cubre ninguna tarea ni ningún plan: si después aparecen, no se construye hasta firmar de nuevo.
4. Pasado un tamaño (más de 5 archivos o 120 líneas de código, más de 3 requisitos, dependencias, o con plan o tareas) deja de ser
   un defecto y no se cierra por aquí. Los límites están en `core/defecto/tamano.js` y no se configuran.
5. `.sdd/VIGENTE.md` se compone solo con especificaciones cerradas y firmadas. Una especificación dice qué cambia o retira de
   otra; si dos chocan se enseñan las dos y Fragua no elige.

## Lo que decide el dueño

- **Principio II** («la especificación y el plan deben ser aprobados»). Un defecto no tiene plan, y su firma puede llegar después
  del código. La lectura de esta decisión: nada se da por hecho sin firma, y firmar con el arreglo delante informa más que firmar
  antes. Si la lectura es más estricta, basta con exigir en `cerrar` una firma anterior (`fragua defecto firmar` ya existe) o
  retirar la orden.
- **Principio I** («todo cambio empieza con una especificación»). Se cumple si el defecto se describe antes. Fragua no puede saber
  si alguien corrigió primero y lo describió después: impide cerrar sin documento, no escribir código.
- **«Proceso de Cambios»** de la constitución enumera plan, tareas y análisis para todo cambio. Si se acepta esta decisión, esa
  lista necesita una excepción para defectos. Aquí no se ha tocado.

## Consecuencias

- Fragua no sabe si la prueba mide justo ese defecto. Se lo dice a quien firma y lo deja escrito en la constancia.
- El registro de firmas no viaja con el proyecto. En integración continua se comprueba que `.sdd/VIGENTE.md` sale de los cierres
  que hay, no que sus firmas sean auténticas. Quien pueda escribir en `.sdd/historial/` puede inventar un cierre: se ve en la revisión.

Pruebas: `tests/defecto.test.js` y `tests/vigente.test.js`.
