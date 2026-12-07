# ADR-76: Trazas OpenTelemetry escritas a mano, activadas solo desde el entorno de la persona

> Estado: propuesta  # propuesta | aceptada | obsoleta | reemplazada-por-ADR-XX
> Fecha: 2026-12-05
> Spec relacionada: 2026-12-05-exportacion-opentelemetry
> Relacionada con: constitución, principios IV (dependencias) y XI (honestidad)
> Autor: Claude, a partir del encargo del plan de la beta pública (falta la aceptación del dueño)

## Contexto

Quien observa sus sistemas con OpenTelemetry quiere ver ahí las ejecuciones. Exportar manda datos fuera del equipo, y lo que Fragua maneja incluye prompts, código y errores.

## Decisión

1. Solo trazas, en OTLP/HTTP con JSON, construidas y enviadas con módulos `node:`. Ninguna dependencia nueva.
2. Solo la activa `FRAGUA_OTEL` en el entorno de la persona. El destino y las cabeceras salen de las variables estándar del exportador. Ningún archivo del proyecto interviene: un proyecto ajeno no puede elegir adónde se mandan datos.
3. Lo que sale es una lista cerrada: nombres de paso, identificadores filtrados, códigos y cifras. No hay opción para incluir contenido.
4. Una sola traza por orden, enviada al terminar. Su fallo se avisa y no cambia nada.
5. Los atributos `gen_ai.*` siguen las convenciones GenAI, que están en estado **Development**; lo propio va con el prefijo `fragua.`.

## Alternativas consideradas

- **El SDK oficial de OpenTelemetry.** Hace más (métricas, protobuf, lotes) a cambio de varias dependencias y de instrumentación automática que podría capturar contenido.
- **Enviar tramo a tramo durante la ejecución.** Se vería en directo, pero exige lotes y vaciado al salir. No compensa para ejecuciones de minutos.
- **Convertir el registro de sucesos con una herramienta aparte.** El registro no tiene las llamadas con su consumo una a una.

## Consecuencias

- Fragua usa `http/json` aunque el exportador estándar proponga `http/protobuf` por defecto. Pedir otro protocolo no envía nada.
- No hay métricas ni registros, ni gRPC, ni compresión, ni certificados propios del exportador, ni proxy.
- Si el proceso se corta antes de terminar, esa orden no deja traza.
- El formato lo mantiene Fragua: un cambio en OTLP o en las convenciones GenAI hay que seguirlo a mano.

## Cuándo revisitar

Cuando las convenciones GenAI se declaren estables, o si se piden métricas o envío en directo.

## Referencias (consultadas el 2026-12-05)

- <https://opentelemetry.io/docs/specs/otlp/> (OTLP 1.12.0)
- <https://opentelemetry.io/docs/specs/otel/protocol/exporter/>
- <https://github.com/open-telemetry/semantic-conventions-genai> (`docs/gen-ai/client-inference.md`, `docs/registry/attributes/gen-ai.md`)
