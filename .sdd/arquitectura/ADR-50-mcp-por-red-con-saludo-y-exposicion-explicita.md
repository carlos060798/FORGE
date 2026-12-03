# ADR-50: Servidor MCP por red: revisiones con saludo sin sesión y exposición solo explícita

> Estado: propuesta  # propuesta | aceptada | obsoleta | reemplazada-por-ADR-XX
> Fecha: 2026-12-02
> Spec relacionada: 2026-12-02-mcp-desplegable. Modifica decisiones de la spec 2026-12-02-mcp-http y, solo para el servidor MCP, del ADR-13 (que sigue igual para `fragua api`)
> Autor: Claude (sesión autónoma; pendiente de aceptación por el dueño)

## Contexto

La spec `2026-12-02-mcp-http` copió el contrato de acceso del ADR-13 (solo `127.0.0.1`, `Host` propio, sin `Origin`) y decidió atender solo la revisión sin estado 2026-07-28. Consecuencia comprobada: Gemini CLI 0.71.1 no conecta (abre con `initialize` y recibe `400`), y detrás de un proxy que conserve el nombre público todo es `403`. El servidor no se podía usar con clientes corrientes ni desplegar sin trucos.

## Decisión (propuesta)

1. `POST /mcp` atiende también las revisiones con saludo (2024-11-05 a 2025-11-25) **sin sesión**: no se emite `Mcp-Session-Id` (la especificación lo deja a elección del servidor), `GET` y `DELETE` responden `405`, la respuesta es siempre un objeto JSON. El mismo `ServidorMcp` que sirve por stdio, uno por petición.
2. Se mantiene `127.0.0.1` por defecto. Otra interfaz exige `--host` (ninguna variable lo sustituye) y una lista exacta de `Host` (`--host-permitido` o `FRAGUA_MCP_HOSTS`).
3. «Expuesto» (interfaz no local o algún `Host` declarado, que es el caso del proxy en la misma máquina) exige `FRAGUA_MCP_TOKEN` de al menos 32 caracteres y deja de imprimir el secreto, que en un servicio acabaría en el registro.
4. `Origin` se sigue rechazando salvo lista exacta (`--origen-permitido` o `FRAGUA_MCP_ORIGENES`), sin cabeceras CORS.
5. Sin TLS propio (va detrás de un proxy TLS) y sin OAuth: límites declarados, no promesas.

## Alternativas consideradas

- **A. Sesiones con `Mcp-Session-Id`**: rechazada. Añade estado en memoria, caducidad y un segundo secreto; la herramienta `verificar` no necesita nada entre peticiones y sin sesión sigue cabiendo detrás de un balanceador.
- **B. Responder por SSE**: rechazada. La especificación permite un objeto JSON; no hay mensajes del servidor al cliente que enviar.
- **C. Pedir al proxy que reescriba `Host` a `127.0.0.1:3003`** (lo que decía la documentación): se rechaza como vía recomendada, porque oculta al servidor que está expuesto y con ello las exigencias del punto 3. Sigue funcionando.
- **D. TLS y OAuth propios**: fuera de alcance (superficie grande sin dependencias).

## Consecuencias

- Sin sesión, `notifications/cancelled` se acepta pero no detiene una verificación en curso lanzada por otra petición; la acota `FRAGUA_MCP_TIMEOUT_S` y no corre otra en paralelo (`ocupado`).
- Cerrar la conexión tampoco detiene la verificación (igual que antes).
- Quien exponga el servidor depende de un secreto único y compartido: sin identidades, sin caducidad, sin límite de intentos. El cupo por hora y por día acota el uso, también el de quien robe el secreto.
- Los lotes JSON-RPC de la revisión 2025-03-26 (que pide aceptarlos al recibir) no se admiten, ni por red ni por stdio: incumplimiento declarado.

## Cumplimiento de la constitución

Principio IV: sin dependencias nuevas. Principio XI: lo no probado (proxy, servicio, otros clientes) queda dicho en `docs/DESPLIEGUE.md`.
