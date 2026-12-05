# ADR-45: La declaración en el chat es evidencia de segunda clase

> Estado: propuesta (pendiente de aceptación formal del dueño)  # propuesta | aceptada | obsoleta | reemplazada-por-ADR-XX
> Fecha: 2026-11-30
> Spec relacionada: 2026-11-30-camino-ligero-accesible (RF-001)
> Relacionada con: ADR-41 (nivel `manual-local`), spec 2026-11-29-camino-ligero-sitio-estatico (RF-004), constitución (principio II: la aprobación es de una persona)
> Autor: Claude (pendiente de aceptación por el dueño)
> Evidencia: simulación de personas del 2026-11-30: una persona no técnica trabaja en el chat de su asistente y no tiene terminal; `--marcar` sale con 2 sin terminal real.

## Contexto

Las casillas de revisión humana del camino ligero (¿se ve bien en el móvil?, ¿tengo derecho a usar las imágenes?) solo se pueden responder con `--marcar`, que exige un terminal real para que **no pueda responder un agente por la persona**. Esa barrera protege la honestidad del informe, pero deja fuera a quien no tiene terminal.

## Decisión

1. **Se añade `--declarar`**, que registra la respuesta sin terminal, con `origen: "chat"`, la respuesta literal de la persona, quién y la huella del contenido. Es una **declaración**, no una aprobación ni una firma.
2. **Es evidencia de segunda clase:** el informe la muestra en un bloque propio («declarada por la persona en el chat, sin comprobar, sin firma») y **nunca** la llama «confirmada», «revisada» ni «verificada». El estado global pasa a `declarado_en_chat`, distinto de `listo`; solo `--aceptar-declaradas` lo admite en `--exigir-revision`.
3. **Decir «no» siempre vale:** una declaración negativa cuenta como rechazada.
4. **`--marcar` no cambia.** La respuesta con terminal real sigue siendo la única que da `listo`.
5. **Se declara el límite sin disimulo:** el código no puede saber quién escribió la respuesta; la declaración es tan fiable como el asistente que la transcribe. Se mitiga con la instrucción a los comandos (preguntar casilla por casilla y transcribir) y mostrando el texto literal.

## Consecuencias

- Una persona sin terminal puede dejar constancia de lo que revisó sin que el informe afirme más de lo que hay.
- Un asistente malicioso o descuidado puede declarar «sí» sin preguntar. El efecto está acotado: no sube a «listo», no firma nada y deja el texto y el origen a la vista. No hay forma técnica de impedirlo sin terminal.
- La constitución no se toca: ninguna aprobación se registra en `.sdd/aprobaciones.jsonl` por esta vía.

## Alternativas descartadas

- **Permitir `--marcar` sin terminal:** desharía la protección y haría que «confirmada» pudiera ser un agente.
- **Un código de un solo uso en el chat:** el asistente lo vería y podría teclearlo; falsa seguridad.
- **No ofrecer nada:** deja el camino ligero inservible para su público.

## Qué debe decidir el dueño

Aceptar o rechazar este ADR; si se acepta, confirmar que `declarado_en_chat` no sea nunca `listo` y que `--aceptar-declaradas` exista como opción explícita.
