# ADR-74: Revisión y seguridad como paso consultivo del ciclo verificado

> Estado: propuesta  # propuesta | aceptada | obsoleta | reemplazada-por-ADR-XX
> Fecha: 2026-12-05
> Spec relacionada: 2026-12-05-revision-y-seguridad-en-el-ciclo
> Relacionada con: ADR-31 (puerto de revisión, en propuesta); ADR-19 (modelos y precios); constitución, principios III, VI y VIII
> Autor: Claude, a partir del encargo del plan de la beta pública (falta la aceptación del dueño)

## Contexto

Fragua trae agentes revisor y de seguridad que el ciclo no usa. ADR-31 diseña un puerto de revisión, pero ese puerto no tiene código: no había nada que reutilizar salvo su diseño. La constitución prohíbe que el flujo dependa del juicio de un modelo.

## Decisión

1. Un nodo `revisar` entre el pase de las pruebas y el éxito. Desactivado sin sección `revision:` en la configuración.
2. Se toma de ADR-31: cambio normalizado y numerado, formato propio de hallazgo, verificación sin modelo (esquema, línea mostrada, duplicados, orden y tope), sin herramientas, garantía G0 y nunca convertir un fallo en un pase.
3. El contenido de los hallazgos no decide nada. Con `modo: exigir` lo único que pausa es que la revisión no quede completa, que es un hecho que comprueba el código.
4. Dos pasos, `calidad` y `seguridad`, con los agentes `revisor` y `seguridad` y un contrato de salida que sustituye el formato de su perfil.
5. Tope propio por tarea además del de sesión; los pasos completos no se repiten sobre el mismo cambio.
6. Usa el proveedor del proyecto. El vocabulario de severidad queda en `critica`, `alta`, `media`, `baja`.

## Alternativas consideradas

- **Pausar ante un hallazgo grave.** Útil, pero el flujo dependería de lo que opine un modelo que además lee código no confiable. Requeriría enmendar el principio VI.
- **Activado de serie en modo informativo.** Cambia el gasto y las llamadas de `fragua run` sin que nadie lo pida.
- **Esperar al puerto completo de ADR-31** (motores externos, revisión en la integración continua). Es más trabajo y el paso del ciclo no lo necesita; los módulos de `core/revision/` quedan como su primera parte.
- **Un proveedor aparte para revisar.** Daría una segunda opinión de otro modelo, con otra clave y otra configuración. Se deja para cuando haya datos de que mejora.

## Consecuencias

- Quien lo active paga hasta dos llamadas más por tarea (cuatro si hay reintentos).
- No hay garantía sobre la calidad de la revisión: no se ha probado con un modelo real ni medido su precisión.
- El estado de la tarea gana un campo y un motivo de pausa; el esquema publicado pasa a 1.3. Un Fragua anterior no reanuda un punto de guardado con el motivo nuevo.

## Cuándo revisitar

Cuando haya mediciones con modelos reales (cuánto encuentra y cuánto inventa), cuando se construya el resto del puerto de ADR-31 o si el dueño decide que algún hallazgo deba pausar la tarea.
