# Servidor MCP de FORGE

> Tipo: Referencia
> Última revisión: 2026-12-30, contra la 5.0.0-beta.4: perfiles, herramientas, opciones y límites. La conformidad del transporte HTTP es la comprobada el 2026-12-05 (spec `2026-12-05-mcp-http-conforme`)

> Especificación: `.sdd/especificaciones/2026-10-03-herramientas-mcp/`. Decisión: `.sdd/arquitectura/ADR-12`.

`fragua mcp` arranca un servidor del protocolo [MCP](https://modelcontextprotocol.io) con el perfil `completo` (por defecto), que expone cuatro herramientas. Con `--perfil verificacion` expone una sola, `verificar` ([mcp-verificar.md](mcp-verificar.md)). Con `--perfil guardian` expone una sola, `guardian_evaluar`: dice si el guardián de Fragua permitiría o bloquearía una acción antes de hacerla. Es **consultiva**, no una barrera: el modelo puede no llamarla o ignorar su respuesta, así que solo impone algo si el anfitrión la invoca desde un hook que pueda bloquear (`fragua guardian evaluar --anfitrion <x>`, ver [contrato/evento-herramienta.md](contrato/evento-herramienta.md)). No lee ni escribe archivos, no ejecuta el comando que se le describe, no llama a ningún modelo y no gasta; la identidad del agente sale de `FRAGUA_AGENTE` en el entorno del usuario, nunca de lo que diga el llamante (`core/mcp/herramientas-guardian.js`). Sin probar con un cliente MCP real de otra herramienta. Un perfil desconocido o una opción mal escrita impide arrancar (`core/mcp/perfiles.js`, `core/mcp/argumentos.js`); las opciones son `--cwd <carpeta>`, `--perfil <nombre>`, `--transporte stdio|http` y, solo con `http`, `--port <n>`, `--host <ip>`, `--host-permitido <nombre>` y `--origen-permitido <origen>` (ver [Transporte HTTP](#transporte-http-desplegable)). Sirve para que **otro agente** (Claude Code u otro cliente MCP) use el aislamiento y las reglas de escritura del [ciclo verificado](ciclo-verificado.md): ejecutar las pruebas del proyecto en un contenedor sin red, y leer y escribir archivos sin salirse del proyecto.

No lo usa el propio ciclo, que sigue llamando a las mismas funciones directamente.

## Cómo configurarlo

En el cliente, como servidor por entrada y salida estándar. Por ejemplo, en el `.mcp.json` del proyecto:

```json
{
  "mcpServers": {
    "forge": { "command": "fragua", "args": ["mcp"] }
  }
}
```

O con la ruta de una instalación concreta, sobre otro proyecto:

```json
{
  "mcpServers": {
    "forge": { "command": "node", "args": ["C:/ruta/a/FORGE/cli/index.js", "mcp", "--cwd", "C:/ruta/al/proyecto"] }
  }
}
```

Con Claude Code: `claude mcp add forge -- fragua mcp`.

`fragua` debe estar instalado y en el `PATH`. La 5.0.0-beta.1 está en npm desde el 2026-12-07 y la 5.0.0-beta.3, desde el 2026-12-28; la 5.0.0-beta.4 del repositorio está preparada y sin publicar (`npm view fragua version` dice qué versión hay); para usar lo de la beta.4, instala desde el clon con `npm install -g .`. Si tu cliente no lo encuentra, usa la forma con `node` y la ruta de `cli/index.js`. No se ha probado el arranque desde un cliente MCP real en Windows, donde el binario global es un `.cmd` (no verificado).

No se añade al `.mcp.json` del propio plugin: lo activa quien lo quiera.

## Las herramientas

| Herramienta | Qué hace |
|---|---|
| `ejecutar_pruebas` | Ejecuta las pruebas del proyecto en el entorno aislado y devuelve si pasan, fallan, agotan el tiempo o si falló el entorno, el código de salida y el final de la salida (sin secretos). **Sin argumentos**: no acepta comandos, ejecuta el que FORGE detecta en el proyecto |
| `leer_archivo` | Lee un archivo del proyecto (hasta 256 KB; avisa si recorta). Puede leer manifiestos y configuración, que no puede escribir |
| `escribir_archivo` | Escribe un archivo (hasta 1 MB), con un respaldo del contenido anterior. Argumento `rol`: `implementacion` (por defecto, no escribe pruebas) o `pruebas` (solo escribe pruebas) |
| `estado` | De solo lectura y sin argumentos: paso (de 5), aprobación, última constancia y siguiente paso, con la forma de [`estado-cambio`](contrato/estado-cambio.schema.json) en `structuredContent` (y el mismo JSON como texto). No aprueba, no avanza de etapa y no escribe: eso lo hace la persona en su terminal |

Los errores (ruta rechazada, entorno no disponible) se devuelven como resultado de la herramienta marcado como error, con la razón, para que el agente pueda corregirlo o decírselo al usuario.

## Qué rechaza

Las mismas reglas que el ciclo, con una sola implementación (`core/ciclo/protocolo-archivos.js`): rutas fuera del proyecto, absolutas o no portables; `.git` (también anidado), `.sdd`, `.claude`, `node_modules`, secretos y credenciales; enlaces simbólicos. Los cambios en dependencias y en configuración que otras herramientas ejecutan solas (`package.json`, `.github/`, `.husky/`, `conftest.py`, `*.config.js`…) **no se aplican**: el error dice que requieren revisión humana. Detalle en [ciclo-verificado.md](ciclo-verificado.md#qué-puede-escribir-un-agente). Además, si todas las tareas abiertas del ciclo declaran sus `archivos`, el rol `implementacion` solo puede escribir en esos; con el estado del ciclo ilegible, la escritura se rechaza.

## Requisitos y comportamiento

- `leer_archivo` y `escribir_archivo` no necesitan nada más.
- `ejecutar_pruebas` necesita **Docker**. Se comprueba al primer uso, no al arrancar. Sin Docker devuelve un error y no ejecuta nada en tu equipo.
- Interruptor y auditoría: si `FRAGUA_MCP_CICLO=apagado` (o un valor no reconocido) o existe `mcp/apagado` en el estado del usuario, ninguna herramienta ejecuta; cada llamada deja una línea en `mcp/auditoria.jsonl` con los nombres de los argumentos, nunca sus valores (`conInterruptorYAuditoria`, en `core/mcp/servidor.js`). Los topes de tiempo, tamaño y cupos por hora/día (`FRAGUA_MCP_*`) son solo del perfil `verificacion`.
- Solo una ejecución a la vez por proyecto, compartida con el ciclo verificado: si hay un `fragua run` en marcha, o dos llamadas simultáneas, la segunda recibe un error de «proyecto ocupado».
- Proyectos en JavaScript/TypeScript, Python o Go: los mismos que el ciclo, con la misma comprobación (`comprobarProyecto`). Un proyecto Go necesita `go.mod` en la raíz.
- Por la salida estándar solo salen mensajes del protocolo; los avisos van a la salida de errores.
- Revisiones del protocolo:
  - **con saludo** (el cliente abre con `initialize`): 2024-11-05, 2025-03-26, 2025-06-18 y 2025-11-25;
  - **sin estado** (no hay saludo: cada petición trae su versión en `_meta`): 2026-07-28, la vigente.

  El servidor atiende las dos a la vez y elige petición a petición. A un cliente que pida sin saludo una revisión que no admite le responde el error `-32022` con las que sí. Qué cambia en cada revisión y de qué página oficial sale: `.sdd/especificaciones/2026-10-09-puesta-al-dia/spikes/mcp-revision-vigente.md`.
- Si `sandbox.runtime` está configurado, `ejecutar_pruebas` usa ese mecanismo de aislamiento; si Docker no lo tiene, devuelve un error y no ejecuta nada. Un mecanismo distinto de `runc` además tiene que estar en `FORGE_RUNTIMES_PERMITIDOS` (variable de entorno del proceso `fragua mcp`): el archivo del proyecto puede ser ajeno y no basta para elegirlo.
- **Con saludo y versión desconocida o ausente**, `initialize` responde `2025-11-25`, la más reciente de las que se admiten con saludo (`VERSION_POR_DEFECTO`, `core/mcp/protocolo.js:35`; antes era `2025-06-18`). Una versión que sí se admite se devuelve tal cual.
- **Peticiones sin `_meta` de versión y sin saludo**: `tools/list` y `tools/call` se atienden como siempre, con la forma de las revisiones con saludo y sin `resultType` (es lo que hacía el servidor antes y lo que esperan los clientes que nunca saludan). `server/discover` y `subscriptions/listen`, que solo existen en la revisión sin estado, responden `-32602` si falta `_meta`.
- **Suscripciones** (`subscriptions/listen`): como mucho 64 abiertas a la vez (por conexión en stdio, por servidor en HTTP). Por stdio, además, sin ids repetidos; en otro caso `-32602`. Cancelar una libera su sitio. La lista de herramientas no cambia, así que se confirma con el filtro vacío y no llega ningún aviso.
- **`initialize` con `_meta` de la revisión sin estado** es, en esa revisión, un método que no existe (`-32601`). Sin ese `_meta` abre el saludo como siempre.

## Transporte HTTP (desplegable)

> Especificaciones: `.sdd/especificaciones/2026-12-02-mcp-http/`, `2026-12-02-mcp-desplegable/` y `2026-12-05-mcp-http-conforme/` (borradores); ADR-50 y ADR-71 (propuestas). Código: `core/mcp/transporte-http.js`, `core/mcp/validacion-http.js`, `core/mcp/acceso-http.js`. Pruebas: `tests/mcp-http*.test.js`. **Guía para ponerlo en un servidor: [DESPLIEGUE.md](DESPLIEGUE.md).**

`fragua mcp --transporte http [--port N]` sirve el perfil `verificacion` por **Streamable HTTP**: una petición `POST /mcp` por mensaje JSON-RPC y **sin sesiones**, así que cabe detrás de un balanceador corriente. La respuesta es un objeto JSON, salvo `subscriptions/listen`, que abre un flujo de eventos. Es el mismo `ServidorMcp` que habla por stdio, con un par de flujos en memoria por petición: no hay una segunda implementación de las herramientas. Atiende las dos épocas del protocolo:

- **Con saludo** (2024-11-05 a 2025-11-25): `initialize` (no se emite `Mcp-Session-Id`, que esas revisiones dejan a elección del servidor), notificaciones y respuestas del cliente (`202`), `tools/list`, `tools/call` y `ping`. `MCP-Protocol-Version` es opcional; si viene después del saludo y no es una admitida, `400` con `-32022`. Un método desconocido es `200` con `-32601`. Desconectarse no cancela. `GET` y `DELETE` responden `405`. Los mensajes agrupados (lotes) no se admiten (`400`).
- **Sin estado** (2026-07-28, la vigente): ver la tabla de abajo. Un mensaje se trata como de esta revisión si declara su versión en `params._meta`, si es `server/discover` o `subscriptions/listen`, si lleva `MCP-Protocol-Version: 2026-07-28` o si lleva `Mcp-Method` sin una versión con saludo en `MCP-Protocol-Version`.

Qué hace y qué exige:

- **Solo el perfil `verificacion`** por red: no escribe, no gasta y ya tiene cupos, tiempos e interruptor (`FRAGUA_MCP_*`, que rigen igual). `--perfil completo` o `--perfil guardian` con `--transporte http` no arrancan y dicen por qué; siguen disponibles por stdio.
- **Escucha en `127.0.0.1`** (puerto `3003` por defecto; `--port 0` elige uno libre) y acepta como `Host` `127.0.0.1:<puerto>`, `localhost:<puerto>` o `[::1]:<puerto>`. Al arrancar imprime **una sola línea JSON** por la salida estándar, `{"url":"http://127.0.0.1:3003/mcp","token":"…"}`, igual que `fragua api`. El secreto es aleatorio (64 hexadecimales) o el de `FRAGUA_MCP_TOKEN` (mínimo 16 caracteres, sin espacios).
- **Exponerlo es explícito**: otra interfaz solo con `--host <ip>` y además `--host-permitido <nombre[:puerto]>` (repetible) o `FRAGUA_MCP_HOSTS`. Con `--host` fuera de la máquina **o** con algún `Host` declarado (proxy en la misma máquina), `FRAGUA_MCP_TOKEN` es obligatorio, de **al menos 32 caracteres**, y la línea de arranque no lo incluye (`{"url":…,"expuesto":true,"interfaz":…,"hosts":[…]}`).
- **Rechaza** un secreto ausente o distinto (`401` con `WWW-Authenticate: Bearer`, también en rutas inexistentes; comparación en tiempo constante), cualquier cabecera `Origin` que no figure en `--origen-permitido` o `FRAGUA_MCP_ORIGENES` (`403`), un `Host` no declarado (`403`, contra DNS rebinding), `Host` repetido (`400`), un `Content-Type` que no sea JSON (`415`), otros métodos (`405`), otras rutas (`404`), cuerpos de más de 1 MiB (`413`) y JSON ilegible (`400`, `-32700`).

Ejemplo con `curl` (el secreto sale de la línea JSON del arranque):

```bash
# Con saludo (lo más corto)
curl -s http://127.0.0.1:3003/mcp -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list"}'
# Revisión 2026-07-28: versión y capacidades en _meta, y las cabeceras que las repiten
curl -s http://127.0.0.1:3003/mcp -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -H "Accept: application/json, text/event-stream" -H "MCP-Protocol-Version: 2026-07-28" -H "Mcp-Method: tools/list" \
  -d '{"jsonrpc":"2.0","id":1,"method":"tools/list","params":{"_meta":{"io.modelcontextprotocol/protocolVersion":"2026-07-28","io.modelcontextprotocol/clientCapabilities":{}}}}'
```

**Alcance, dicho sin adornos.** No hay TLS propio ni OAuth. Para exponerlo fuera de la máquina hace falta **un proxy TLS delante** que conserve el `Host` público (declarado con `--host-permitido`) y repartir el secreto por un canal privado: ver [DESPLIEGUE.md](DESPLIEGUE.md). El secreto es único y compartido, sin límite de intentos fallidos. Para abrirlo a **terceros** falta un servidor de recursos OAuth 2.1 (metadatos RFC 9728, validación de tokens emitidos por un servidor de autorización): no está implementado y queda como límite declarado, no como promesa.

### Conformidad con la revisión 2026-07-28

Contrastada el 2026-12-05 con la especificación publicada, marcada allí como vigente: [versiones](https://modelcontextprotocol.io/specification/versioning), [Streamable HTTP](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http), [protocolo base](https://modelcontextprotocol.io/specification/2026-07-28/basic/index), [versionado](https://modelcontextprotocol.io/specification/2026-07-28/basic/versioning), [descubrimiento](https://modelcontextprotocol.io/specification/2026-07-28/server/discover), [suscripciones](https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/subscriptions), [cancelación](https://modelcontextprotocol.io/specification/2026-07-28/basic/patterns/cancellation) y [herramientas](https://modelcontextprotocol.io/specification/2026-07-28/server/tools).

**Cubierto** (con prueba en `tests/mcp-http-conforme.test.js` y los demás `tests/mcp-http*.test.js`):

| Exigencia | Comportamiento |
|---|---|
| Un punto de entrada con `POST` | `/mcp`; `GET`, `DELETE` y el resto, `405` |
| Validar `Origin` | Presente y no declarado: `403` |
| `MCP-Protocol-Version`, `Mcp-Method` y, en `tools/call`, `Mcp-Name` | Falta, no coincide con el cuerpo (los valores distinguen mayúsculas) o lleva caracteres no admitidos: `400`, `-32020` |
| `Mcp-Name` codificado `=?base64?…?=` | Se descodifica antes de comparar; mal codificado, `400`, `-32020` |
| `protocolVersion` y `clientCapabilities` en `_meta` | Si faltan: `400`, `-32602` |
| Versión no admitida | `400`, `-32022`, con `data.supported` y `data.requested` |
| Método que no existe (incluidos `initialize` con `_meta` moderno y `ping`) | `404`, `-32601` |
| Avisos | `202` sin cuerpo; no se les exigen cabeceras, pero las que traigan deben coincidir |
| Mensaje mal formado, respuesta enviada por el cliente, lote | `400`, `-32600`; el error no lleva `id` si no se pudo leer |
| `server/discover`, `resultType`, `ttlMs`, `cacheScope`, `serverInfo` | Sí |
| `subscriptions/listen` | Flujo de eventos: acuse con filtro vacío, señal de vida cada 15 s, respuesta final al detener el servidor; 64 a la vez, después `503` |
| Desconexión del cliente | Cancela la petición; `verificar` detiene su contenedor y lo anota como cancelada |
| Sin sesiones ni reanudación | No se emite `Mcp-Session-Id`; ese y `Last-Event-ID` se ignoran |

**No cubierto:**

- **Autorización** del protocolo (OAuth 2.1; la especificación la pide como «SHOULD» y admite esquemas propios): se usa un secreto compartido.
- **La cabecera `Accept`** del cliente no se comprueba: se responde igual aunque no declare los dos tipos que está obligado a declarar.
- **`Mcp-Param-*`**: ninguna herramienta declara parámetros en cabeceras, así que se ignoran.
- **`-32021`** (falta una capacidad del cliente): no se emite porque ninguna herramienta pide capacidades.
- **Sin flujo de eventos para `tools/call`**: no hay avisos de progreso ni registro (`logging`, obsoleto), ni peticiones de datos a mitad de llamada (`input_required`).
- **Recursos, plantillas de conversación, autocompletado, paginación y extensiones** (por ejemplo, tareas): no existen en este servidor.
- **`subscriptions/listen`** no tiene duración máxima ni límite por cliente, y no exige el campo `notifications`.
- **Revisiones con saludo**: sin sesión, así que `notifications/cancelled` llega en otra petición y no detiene nada; los lotes que la revisión 2025-03-26 pide aceptar no se admiten; el transporte HTTP+SSE de 2024-11-05 (obsoleto) tampoco.
- Por **stdio** no cambia nada salvo el caso de `initialize` con `_meta` moderno; sus límites están abajo.

**Cómo se comprobó fuera de la suite del repositorio** (2026-12-05, Windows 11, Node 24.20.0, paquetes oficiales instalados en una carpeta temporal y sin añadirlos al repositorio; en la misma máquina, sin modelo ni Docker):

- Clientes oficiales por HTTP: `@modelcontextprotocol/client` 2.4.0 (negociación automática, fijado a 2026-07-28 y con saludo: conecta, lista, llama a `verificar` con una verificación falsa; en la revisión vigente, además, se suscribe y cancela una llamada) y `@modelcontextprotocol/sdk` 1.32.2 (saludo, `ping`, lista y llamada). Por stdio, los dos conectan y listan.
- Suite oficial `@modelcontextprotocol/conformance` 0.2.0-alpha.12 (versión preliminar), a través de un intermediario local que solo añade el secreto y con herramientas de prueba: pasan enteros `server-initialize`, `ping`, `tools-list`, `tools-call-simple-text`, `tools-call-error`, `dns-rebinding-protection` y `http-header-validation` (14 de 14). `server-stateless`: 24 de 28; las 4 restantes piden herramientas de diagnóstico para capacidades no declaradas, `input_required` y registro, que este servidor no tiene. `caching`: 4 de 7; las 3 restantes piden recursos y plantillas. `server-session-lifecycle` no aplica (sin sesiones) y `server-sse-multiple-streams` solo da un aviso por lo mismo. **No se ejecutó la suite completa**: el resto de escenarios son de funciones que no existen aquí.
- Con productos: Gemini CLI 0.71.1 (conecta) y Codex 0.172.0 (conecta, lista y llama a `verificar`), probados el 2026-12-02, **antes** de este cambio y no repetidos. Con los demás, sin probar por HTTP.

## Límites conocidos

- **Por stdio no hay autenticación**: el servidor lo lanza tu cliente como proceso hijo y confía en él. Por HTTP (solo el perfil `verificacion`) hay secreto, `Origin` y `Host`, pero no TLS ni OAuth: ver [Transporte HTTP](#transporte-http-desplegable) y [DESPLIEGUE.md](DESPLIEGUE.md) antes de exponerlo fuera de la máquina. Por HTTP y con saludo no hay sesión: ni la cancelación del cliente ni su desconexión detienen una verificación en curso, que acota `FRAGUA_MCP_TIMEOUT_S`. En la revisión 2026-07-28, desconectarse sí la detiene.
- **Un agente con estas herramientas puede escribir código dañino en `src/`.** Se ejecuta solo dentro del contenedor, pero queda en tu proyecto. Revisa el diff antes de hacer commit. Una configuración ejecutable que no esté en las listas de rutas se escribiría.
- **Los respaldos se guardan, pero no hay herramienta para restaurarlos**: están en `.sdd/motor/mcp-<n>/respaldo/mcp/archivos/`.
- **Cancelar no detiene cualquier herramienta**: la señal de cancelación llega a todas (por stdio con `notifications/cancelled`, con saludo o sin él; por HTTP, la desconexión en la revisión sin estado) y su respuesta ya no se envía, pero solo `verificar` la usa para detener su trabajo. `ejecutar_pruebas` o `escribir_archivo`, si ya empezaron, terminan y sus efectos se aplican (la especificación pide dejar de trabajar, «SHOULD»). Abierto (revisión H-09).
- **`supported` de `-32022` lista solo `2026-07-28`** en la revisión sin estado: es con lo que se puede reintentar en esa forma, y es lo que hace el SDK oficial 2.4.0; el ejemplo de la especificación lista además una con saludo (ADR-71). El mensaje nombra las de saludo.
- **Peticiones de más de 10 MiB por línea se descartan** (`MAX_LINEA`, en `core/mcp/protocolo.js`).
- **No hay mensajes agrupados** (retirados en la versión 2025-06-18 del protocolo); solo herramientas: ni recursos, ni prompts, ni muestreo.
- **El resultado de las pruebas se decide por el código de salida**, con los mismos límites que el ciclo: un `process.exit(0)` en el código falsea un éxito.
- De la revisión 2026-07-28 se implementa lo que necesita un servidor de herramientas: `server/discover`, `tools/list`, `tools/call`, la cancelación y una suscripción que no notifica nada.
- Probado con el cliente oficial del SDK de MCP por stdio (con Docker real en Windows en las revisiones con saludo) y por HTTP (ver arriba, sin Docker). **No probado con Claude Code ni con la mayoría de los clientes**, ni en un servidor Linux con Docker, ni a través de un proxy tras este cambio.

Esquemas públicos del resultado de `verificar`: [`docs/contrato/resultado-verificar.schema.json`](contrato/resultado-verificar.schema.json).
