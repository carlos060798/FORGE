# ADR-81 — Lo que solo hace la persona se pide en un terminal real, con código

Estado: propuesta (decidida por delegación, informe 540, 2026-12-09; falta la aceptación humana, J-01)
Fecha: 2026-12-08

## Contexto

Una variable de entorno la fija cualquier proceso, también un asistente que lance órdenes. Con `FRAGUA_BUDGET_CALLS=500` el tope diario de la suscripción pasaba de 60 a 500 llamadas (121 R2). El plan enumera cinco acciones que solo debe hacer la persona: desinstalar, conceder el permiso de gasto, importar una etapa, confirmar pruebas manuales y subir topes.

## Decisión

- Subir un tope de la suscripción exige un terminal real (stdin y stdout TTY, fuera de CI) y teclear el código de un solo uso de `confirmarConCodigo`: `fragua config set suscripcion.llamadas_dia <N>` o `suscripcion.tokens_dia <N>`. Se guarda junto al permiso, fuera del proyecto, recortado al máximo de `core/libro-costos.js`.
- `FRAGUA_BUDGET_CALLS` y `FRAGUA_BUDGET_TOKENS` solo pueden bajar el tope que rige (el concedido o 60 / 600.000).
- Conceder el permiso de gasto ya seguía esta regla (ADR-80).

## El guardián (decisiones 3.7 y 3.8 del informe 540)

Desde el asistente se bloquea: `fragua desinstalar`, `fragua permitir`, `fragua config set suscripcion.*`, fijar `FRAGUA_BUDGET_USD` (delante de la orden, con `export`, `env`, `set`, `setx`, `$env:` o desde .NET) y pasar `--presupuesto-extra`. Leer o nombrar la variable no se bloquea.

`FRAGUA_BUDGET_USD` se mantiene: la persona puede subir con ella el tope en dólares, también en integración continua.

## Lo que no cubre todavía

Ninguna de las acciones de este registro queda sin pedir el terminal y el código: importar una etapa y marcar pruebas manuales (`fragua comprobar-sitio --marcar`) ya lo piden.

## Límite

No es una barrera contra quien ya ejecuta código en tu equipo: puede reescribir el archivo guardado fuera del proyecto.
