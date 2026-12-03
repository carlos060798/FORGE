# Especificación: servidor MCP por Streamable HTTP (desplegable)

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-02
> Relacionada con: spec `2026-12-01-independencia-del-anfitrion` (R006, CA-006-01 y CA-006-02); ADR-12 (servidor MCP sin dependencias); ADR-13 (API HTTP separada del panel); spec `2026-10-14-ciclo-por-mcp`
> Fuente del protocolo: https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http (leída el 2026-12-01: una petición HTTP por mensaje, sin endpoint GET ni sesiones de protocolo; cabeceras `Mcp-Method` y `Mcp-Name`; el servidor DEBE validar `Origin`) y https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization (OAuth 2.1 como servidor de recursos, OPCIONAL)

## 1. Contexto y motivación

El servidor MCP de Fragua habla solo por entrada y salida estándar: un cliente tiene que lanzarlo como proceso hijo en la misma máquina. La finalidad declarada por el dueño incluye «poder desplegarse en un servidor» e «interactuar mediante MCP». La revisión 2026-07-28 del protocolo quita las sesiones y el flujo GET del transporte HTTP, así que un servidor de herramientas sin estado, como el perfil `verificacion` de Fragua, cabe detrás de un balanceador corriente con una petición POST por mensaje.

## 2. Objetivo

`fragua mcp --transporte http` sirve el perfil `verificacion` por Streamable HTTP, en la propia máquina por defecto, con un secreto de arranque, y rechaza todo lo que la revisión 2026-07-28 manda rechazar. OAuth 2.1 y la exposición fuera de la máquina quedan documentados como el paso siguiente, no como algo que esta entrega haga.

## 3. Decisiones

- Solo el perfil `verificacion` por red (CA-006-02): no escribe, no gasta y ya tiene cupos (`core/mcp/limites.js`). Los perfiles `completo` y `guardian` por HTTP se rechazan al arrancar.
- Solo la revisión sin estado (2026-07-28): cada petición trae `_meta` con su versión; `initialize` por HTTP se rechaza con 400 (ese transporte ya no tiene sesiones). Las revisiones con saludo siguen por stdio.
- El mismo contrato de acceso que `fragua api` (ADR-13): escucha en `127.0.0.1`, exige `Authorization: Bearer <secreto>` (aleatorio por arranque o `FRAGUA_MCP_TOKEN`, mínimo 16 caracteres), rechaza `Origin` (403) y un `Host` que no sea el propio (403), cuerpo JSON de hasta 1 MiB, método `POST` en `/mcp`.
- Sin dependencias nuevas: `node:http` y el `ServidorMcp` existente, con un par de flujos en memoria por petición.

## 4. Requisitos y criterios de aceptación

### Requisito 001: transporte

- **CA-001-01** `POST /mcp` con un JSON-RPC sin estado válido responde `200` con `Content-Type: application/json` y el mismo objeto que respondería el servidor por stdio (`result` con `resultType`, o `error`).
- **CA-001-02** Una notificación (sin `id`) responde `202` sin cuerpo.
- **CA-001-03** Faltan o no coinciden `Mcp-Method` (con `method` del cuerpo) o `Mcp-Name` (con `params.name` en `tools/call`): `400`.
- **CA-001-04** `initialize` o una petición sin `_meta` de versión sin estado: `400` con un cuerpo JSON-RPC de error que dice que el transporte HTTP solo atiende la revisión 2026-07-28.
- **CA-001-05** `GET`, otras rutas y otros métodos: `405` o `404`; cuerpo que no es `application/json`: `415`; cuerpo de más de 1 MiB: `413`; JSON ilegible: `400` con error JSON-RPC `-32700`.

### Requisito 002: acceso

- **CA-002-01** Sin `Authorization: Bearer <secreto>` o con otro secreto: `401` (comparación en tiempo constante), también para rutas que no existen.
- **CA-002-02** Con cabecera `Origin`: `403`. `Host` distinto de `127.0.0.1:<puerto>` o `localhost:<puerto>`: `403`. `Host` repetido: `400`.
- **CA-002-03** El secreto se imprime una sola vez en una línea JSON (`{"url","token"}`) por la salida estándar al arrancar, como `fragua api`; `FRAGUA_MCP_TOKEN` lo fija y debe tener al menos 16 caracteres sin espacios.

### Requisito 003: perfiles y arranque

- **CA-003-01** `fragua mcp --transporte http [--port N]` arranca con el perfil `verificacion`; `--perfil completo` o `--perfil guardian` con `--transporte http` no arranca y dice por qué (CA-006-02).
- **CA-003-02** `--transporte stdio` (o sin la opción) se comporta exactamente como hoy; un valor desconocido no arranca.
- **CA-003-03** Los cupos, tiempos y el interruptor del perfil `verificacion` (`FRAGUA_MCP_*`) rigen igual por HTTP.

### Requisito 004: documentación

- **CA-004-01** `docs/servidor-mcp.md` explica el transporte, su alcance (misma máquina, sin TLS, sin OAuth), cómo ponerlo detrás de un proxy TLS y qué falta para exponerlo a terceros (OAuth 2.1 como servidor de recursos, RFC 9728).

## 5. Fuera de alcance

OAuth 2.1, TLS propio, escuchar fuera de `127.0.0.1`, los perfiles `completo` y `guardian` por red, el transporte HTTP+SSE antiguo (obsoleto en 2026-07-28), un cliente MCP oficial (sin probar; queda en `verificacion.md`).
