# ADR-71: Servidor MCP por red conforme a la revisión 2026-07-28: flujo de eventos para las suscripciones y cancelación por desconexión

> Estado: propuesta  # propuesta | aceptada | obsoleta | reemplazada-por-ADR-XX
> Fecha: 2026-12-05
> Spec relacionada: 2026-12-05-mcp-http-conforme
> Modifica ADR-50 (propuesta) solo en su alternativa B (respuestas por SSE) y en la consecuencia sobre la cancelación; la exposición, el secreto, la ausencia de sesiones y la de TLS y OAuth siguen igual
> Autor: Claude (pendiente de aceptación por el dueño)

## Contexto

La revisión vigente del protocolo (2026-07-28, leída el 2026-12-05 en <https://modelcontextprotocol.io/specification/versioning>) exige cosas que el transporte por red no hacía. La suite oficial de conformidad (`@modelcontextprotocol/conformance` 0.2.0-alpha.12) daba 13 de 28 comprobaciones superadas en el escenario `server-stateless` y avisaba del código de error en las cabeceras.

## Decisión (propuesta)

1. **Cabeceras contrastadas con el cuerpo.** En la revisión sin estado, `MCP-Protocol-Version`, `Mcp-Method` y, al llamar a una herramienta, `Mcp-Name` son obligatorias. Las discrepancias son `400` con `-32020`; los campos de `_meta` que faltan, `400` con `-32602`; la versión no admitida, `400` con `-32022`; el método inexistente, `404` con `-32601`.
2. **`subscriptions/listen` responde con un flujo de eventos** (acuse, señales de vida cada 15 s, respuesta final al detener el servidor), con un tope de 64 abiertas por servidor (`503` al superarlo). Es el único caso en que hay flujo: el resto responde un objeto JSON.
3. **Desconectarse cancela la petición**, solo en la revisión sin estado, y la señal llega a la herramienta (`verificar` detiene su contenedor). Con saludo no, como pide la especificación.
4. **La época se decide por el cuerpo y la versión declarada.** `Mcp-Method` junto a una versión con saludo en la cabecera se ignora: hay clientes que la mandan (la propia suite oficial). `initialize` con `_meta` de una revisión sin estado es un método inexistente.
5. **`supported` de `-32022` en la revisión sin estado lista solo las versiones con las que se puede reintentar en esa forma** (`2026-07-28`), como hace el SDK oficial 2.4.0; el mensaje nombra además las de saludo. El ejemplo de la especificación lista también una con saludo: ofrecerla ahí invitaría a repetir la misma petición con ella y recibir el mismo rechazo.
6. Sin dependencias nuevas. La suite y los clientes oficiales se usan para comprobar, instalados fuera del repositorio.

## Alternativas consideradas

- **A. No implementar `subscriptions/listen` por red** (método inexistente): rechazada. La especificación pide soportar los patrones de mensajes del protocolo base, y el cliente oficial permite suscribirse aunque la lista no cambie.
- **B. Acusar recibo y cerrar enseguida con la respuesta final**: rechazada. Está permitido que el servidor la cierre, pero un cliente que reconecta lo haría en bucle.
- **C. Mantener la cabecera de versión como opcional** para no romper a nadie: rechazada. Es obligatoria, y sin ella un intermediario no puede fiarse de las demás.
- **D. Usar el SDK oficial como implementación**: rechazada por el principio IV; el subconjunto que necesita un servidor de herramientas es pequeño.

## Consecuencias

- **Cambio de comportamiento:** un cliente de la revisión sin estado que no enviara `MCP-Protocol-Version` deja de funcionar. Un fallo de la señal de la época (cabeceras raras) se ve ahora como un `400` con el motivo.
- Cada suscripción ocupa una conexión; exige el secreto y la acota el tope, sin duración máxima ni límite por cliente.
- Detener el servidor puede tardar hasta 1 s más si un cliente suscrito no lee.
- Una conexión que se corta por la red cancela la verificación en curso en la revisión sin estado, y el cupo ya está gastado.
- Un proxy intermedio tiene que dejar pasar el flujo sin acumularlo (se envía `X-Accel-Buffering: no`) y propagar la desconexión. No probado con proxies reales en esta decisión.

## Cumplimiento de la constitución

Principio IV: sin dependencias nuevas. Principio VI: época, rechazo y estado salen de cabeceras, campos y códigos, no de textos. Principio XI: lo no cubierto queda en `docs/servidor-mcp.md`.
