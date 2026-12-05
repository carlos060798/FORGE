# ADR-42: Unificación del eje de modos (`sesion.modo` y `motor.modo`)

> Estado: propuesta (pendiente de aceptación formal del dueño)  # propuesta | aceptada | obsoleta | reemplazada-por-ADR-XX
> Fecha: 2026-11-29
> Spec relacionada: 2026-11-29-camino-ligero-sitio-estatico (CA-008-06)
> Relacionada con: ADR-28 (modos de dos ejes que solo suben), spec 2026-11-27-modos-de-riesgo-y-persona
> Autor: Claude (pendiente de aceptación por el dueño)
> Evidencia: lectura de `commands/sdd.modo.md`, `core/modos/tabla.js`, `commands/sdd.implementar.md`, `docs/core-concepts.md` y `docs/limitations.md`

## Contexto

Hoy conviven tres cosas con nombres parecidos:

- `sesion.modo` (`normal`, `rapido`, `prototipo`): lo cambia `/sdd.modo`, solo lo leen los textos de los comandos y no hay código en `core/` que lo lea. `commands/sdd.implementar.md` ya lo retiró de ese comando.
- `motor.modo` (`ciclo` o `clasico`): decide cómo corre `forge run`.
- `modo.riesgo`, `modo.persona` y `modo.datos` (ADR-28): los ejes que el código sí aplica, que solo suben.

Dos defectos conocidos en `/sdd.modo`: la comprobación de la sección `sesion:` mezcla `||` y `&&` y sale siempre con 1, y la orden `sed` que cambia `modo:` reescribe también `motor.modo` porque busca solo `  modo:` sin acotar la sección. La documentación no coincide entre sí (`core-concepts.md`, `sdd.implementar.md`, `limitations.md`).

## Decisión

1. **Se corrigen los dos defectos de `/sdd.modo` sin cambiar el significado de ningún modo:** la comprobación sale 1 solo si falta el archivo o la sección, y el cambio de valor solo afecta a la línea `modo:` de la sección `sesion:`.
2. **No se crea ningún modo nuevo ni se une `sesion.modo` con `modo.riesgo` en este bloque.** Se documenta que `sesion.modo` es un ajuste de texto de los comandos, sin efecto en el motor, y que lo que el motor aplica son los ejes de ADR-28.
3. **Se alinea la documentación** (`core-concepts.md`, `sdd.implementar.md`, `limitations.md`) con esta descripción única.
4. Una unión real de `sesion.modo` con los ejes de ADR-28 (por ejemplo, que `prototipo` se traduzca a un valor de `modo.riesgo`) se **difiere** a un ADR posterior, porque cambiaría garantías y cifras que hoy son propuestas sin datos.

## Alternativas consideradas

- **A. Retirar `sesion.modo`:** rompe la interfaz pública (formato de `.sdd/sdd.config.yaml`) y exige versión MAYOR.
- **B. Unir ya `sesion.modo` y `modo.riesgo`:** fuera de alcance; cambia exigencias del motor.
- **C. Dejarlo como está:** el comando seguiría reescribiendo `motor.modo` y la documentación seguiría contradiciéndose.

## Consecuencias

### Positivas
- `/sdd.modo` deja de alterar `motor.modo` y de salir con error cuando todo está bien.
- Una sola descripción de qué hace cada modo.

### Negativas
- Sigue habiendo dos conceptos con nombre parecido hasta el ADR posterior.

### Neutrales
- No cambia código del motor.

## Qué no está resuelto y se declara

- La unión real de los ejes (ver decisión 4).
- Si el ahorro de tokens que cita `/sdd.modo` se cumple **[NV]**: no está medido.
