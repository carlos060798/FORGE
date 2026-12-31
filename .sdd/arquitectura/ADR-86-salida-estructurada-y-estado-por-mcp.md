# ADR-86 — Salida estructurada en `verificar` y una herramienta `estado` de solo lectura

Estado: propuesta (decidida por delegación, informe 540, 2026-12-09; falta la aceptación humana, J-01)
Fecha: 2026-12-09

## Contexto

Quien llama a `verificar` por MCP tenía que interpretar un texto, y no había forma de preguntar en qué punto está el cambio sin leer archivos del proyecto.

## Decisión

- `verificar` anuncia como `outputSchema` el esquema publicado en `docs/contrato/` y devuelve el objeto en `structuredContent`. El texto se mantiene.
- El perfil `completo` (stdio) gana `estado`: sin argumentos, solo lee, devuelve `estado-cambio` 1.0, el mismo objeto que `fragua status --json` y el panel.
- Por MCP no se aprueba ni se avanza de etapa.
- `estado` no entra en `verificacion`, que es el perfil que se sirve por red. Decidido: no; si se reabre, perfil nuevo `lectura`, nunca ampliar `verificacion`.
- Los esquemas se leen del paquete, nunca del proyecto.

## Consecuencias

La lista por defecto pasa de tres a cuatro herramientas. Los valores que salen de archivos del proyecto (nombre de la especificación) son datos, no instrucciones; la orden y el texto del siguiente paso salen de listas fijas del programa.
