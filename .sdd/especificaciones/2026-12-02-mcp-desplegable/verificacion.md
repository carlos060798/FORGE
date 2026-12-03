# Verificación: servidor MCP por red usable por clientes corrientes y desplegable

> Estado: verificación sin aprobar. La spec sigue en `borrador` y ADR-50 en `propuesta`: la ratificación es del dueño.
> Fecha: 2026-12-02. Equipo: Windows 11, Node 24, Git Bash, Docker Desktop 29.7.2 (contenedores Linux), Gemini CLI 0.71.1, Codex 0.172.0. Rama `tmp/arq-f4`.
> No se envió ningún prompt a ningún modelo.

## H13 comprobado antes de corregir

Cierto. Sobre la base (`2db82c1`), `core/mcp/transporte-http.js` respondía `400` a `initialize`, solo admitía como `Host` los tres nombres locales (`403` para cualquier otro), no había `--host` en `core/mcp/argumentos.js` ni guía, contenedor o ejemplo de servicio. La falta de conexión de Gemini CLI constaba en `2026-12-03-antigravity-y-mcp/verificacion.md`; las pruebas en rojo (`3ddd226`) reproducen los rechazos.

## Criterios

| Criterio | Estado | Evidencia |
|---|---|---|
| CA-001-01 a CA-001-07 revisiones con saludo sin sesión; la sin estado no cambia | **Tiene prueba** | `tests/mcp-http-saludo.test.js`, `tests/mcp-http.test.js` |
| CA-002-01, CA-002-02 solo `verificar`, interruptor y cupo por hora con saludo | **Tiene prueba** (el cupo, con una verificación falsa) | `tests/mcp-http-saludo.test.js` |
| CA-003-01 a CA-003-08 exposición explícita | **Tiene prueba**. CA-003-04 escucha de verdad en `0.0.0.0`; ninguna prueba conecta desde otra máquina | `tests/mcp-http-exposicion.test.js` (incluye el proceso real) |
| CA-003-09 límite en bytes; comparación en tiempo constante | **Parcial**: los bytes tienen prueba; el tiempo constante **no se mide** (se comparan resúmenes SHA-256 con `timingSafeEqual`, `core/mcp/acceso-http.js`) | misma suite |
| CA-004-01, CA-004-02 opciones y variables | **Tiene prueba** | misma suite |
| CA-005-01, CA-005-02 guía y ejemplos | **Tiene prueba** de contenido (solo lee archivos) y prueba manual abajo | `tests/mcp-despliegue.test.js` |
| CA-006-01 aviso al configurar HTTP | **Tiene prueba** | `tests/mcp-anfitrion.test.js` |

Sin prueba automática: los plazos de recepción (cabeceras 15 s, petición 30 s) y el tope de 256 conexiones del servidor. A mano: con esos plazos, una herramienta que tarda 65 s responde `200` (no cortan la verificación). Que corten a un cliente lento no se comprobó.

## Prueba real sin modelo

Guiones temporales fuera del repositorio; `HOME`, `CODEX_HOME` y estado de Fragua temporales; secretos aleatorios no impresos.

| Qué | Resultado |
|---|---|
| Gemini CLI 0.71.1, `gemini mcp list` contra `node cli/index.js mcp --transporte http` (HOME temporal, confianza en `GEMINI_CLI_TRUSTED_FOLDERS_PATH`, sin `--skip-trust` ni `--yolo`) | `✓ fragua: http://127.0.0.1:<puerto>/mcp (http) - Connected`. Con secreto equivocado, `Disconnected` |
| Peticiones que hace Gemini (intermediario que las apunta) | `initialize` 200, `notifications/initialized` 202, `GET` 405, `ping` 200; sin `MCP-Protocol-Version`, sin `Origin` |
| Codex 0.172.0, `mcp list` y `app-server` (`CODEX_HOME` temporal, configuración de `planMcp`) | `mcp list` habilitado con `Bearer token`; `mcpServerStatus/list` devuelve `serverInfo` y la herramienta `verificar`; `mcpServer/startupStatus/updated`: `starting` y `ready`; `mcpServer/tool/call` de `verificar` responde (proyecto vacío). Envía `MCP-Protocol-Version: 2025-06-18`. `app-server` intentó además abrir su canal con el proveedor y falló por no haber credenciales |
| `verificar` por HTTP con saludo, en el equipo, proyecto JavaScript mínimo tras `fragua verificar` | `pasa`, código 0 |
| Imagen de `configuracion-ejemplo/despliegue/Dockerfile` | Se construye; proceso `uid=1000(node)`; sin variables o con secreto corto no arranca y lo explica; el secreto no aparece en `docker logs`; `docker stop` sale con 0 |
| Bloque nginx de `docs/DESPLIEGUE.md`, tal cual, compartiendo la red del contenedor, certificado autofirmado | `nginx -t` correcto; `initialize`, `tools/list` 200; `GET` 405; `Origin` 403; secreto malo 401; directo al puerto publicado con otro número, 403 |
| Gemini CLI por `https://localhost:8443/mcp` a través de ese nginx (`NODE_EXTRA_CA_CERTS`) | `Connected` |
| `verificar` dentro del contenedor con el proyecto montado | `infraestructura`, «Docker no está disponible» (límite declarado en la guía) |
| `fragua-mcp.service` con `systemd-analyze verify` (systemd 252 en un contenedor Debian) | salida 0 |

Al terminar se borraron la imagen de prueba, `nginx:alpine` y `node:22-slim`; queda en el equipo la base fijada `node:22-alpine@sha256:0e17…` que descargó `fragua verificar`.

## No se hizo o no se probó

- El servicio arrancado en un Linux con systemd, su endurecimiento junto a Docker y los pasos de instalación de la guía (sección 1). Docker sin root. Caddy. Certificado y nombre públicos. `$http_host` con otro puerto. El límite de peticiones de nginx.
- Una verificación larga a través del proxy o frente al tiempo de espera de un cliente. Una llamada a la herramienta desde una sesión con modelo.
- Claude Code, Antigravity, Cursor, Kiro y demás clientes por HTTP; el cliente oficial del SDK de MCP por HTTP (`FORGE_MCP_SDK` no está instalado). Escucha en IPv6. `--origen-permitido` con un cliente real.
- Lotes JSON-RPC: no se admiten (la revisión 2025-03-26 pide aceptarlos al recibir). Tampoco por stdio.
- Sesiones, SSE, reanudación, cancelación entre peticiones, límite de intentos, TLS propio, OAuth.

## Pruebas existentes que cambian a propósito

- `tests/mcp-http.test.js`, CA-001-04: `initialize` ya no se rechaza (queda la parte de la petición con cabeceras de la revisión sin estado y sin `_meta`). Modifica CA-001-04 de `2026-12-02-mcp-http`.
- `tests/mcp-anfitrion.test.js`: la prueba del aviso HTTP.

## Suites ejecutadas

- `tests/mcp-*.test.js`, `tests/cli-*.test.js`, `docs-sin-afirmaciones-retiradas`, `contenido-neutral`, `consistency`, `consistencia-cifras`, `release-safety`, `doctor-banner-mcp`, `doctor-mcp-perfil`: 455 pruebas, 452 pasan, 3 omitidas, 0 fallan.
- `tests/instalacion-*.test.js` y `tests/docs-*.test.js`: 96 de 96.
- `npm run typecheck` y los tres `--verificar`: en verde.
- `npm run emular`: **falla** en `scripts/emular-instalacion.mjs:350` (`EVENTOS` no tiene entrada para `antigravity`, que sí está en `PLANTILLAS_HOOKS`). Ni el guion ni las plantillas cambian en esta rama: viene de la base. No se corrigió (fuera del encargo).
- No se ejecutó `npm test` completo.

## Observado y no corregido

- `subscriptions/listen` por HTTP (revisión sin estado) devuelve como cuerpo el aviso de suscripción aceptada, no una respuesta con `id`. Ya era así.
- Un proyecto sin lenguaje reconocido da veredicto `falla` en `verificar`, no `infraestructura` ni `sin_pruebas`. Ajeno al transporte.

## Decisiones que quedan para el dueño

1. Ratificar ADR-50: permitir la exposición fuera de la máquina (antes, solo `127.0.0.1`).
2. ¿Admitir lotes para cumplir 2025-03-26 al pie de la letra, o retirar esa revisión de la lista?
3. ¿Publicar una imagen oficial? Hoy solo hay un ejemplo, y en él `verificar` no funciona.

## Texto para CHANGELOG e INDICE

### (a) Párrafo de CHANGELOG

```
### Añadido (2026-12-02; spec `2026-12-02-mcp-desplegable`, borrador; ADR-50, propuesta)

- **El MCP por HTTP sirve a los clientes corrientes.** `fragua mcp --transporte http` atiende además las revisiones del protocolo que abren con `initialize`, sin sesión (sin `Mcp-Session-Id`; `GET` y `DELETE` responden 405). La revisión sin estado 2026-07-28 no cambia. Comprobado sin modelo: Gemini CLI 0.71.1 lo marca `Connected` y Codex 0.172.0 lo arranca, lista y llama a `verificar`.
- **Exposición solo explícita.** Nuevas opciones `--host`, `--host-permitido` y `--origen-permitido` (variables `FRAGUA_MCP_HOSTS` y `FRAGUA_MCP_ORIGENES`). Por defecto sigue en `127.0.0.1`. Expuesto (otra interfaz o algún `Host` declarado) exige `FRAGUA_MCP_TOKEN` de 32 caracteres o más y ya no imprime el secreto. El límite de 1 MiB se mide en bytes. Sin TLS propio ni OAuth.
- **Guía de despliegue** (`docs/DESPLIEGUE.md`) y ejemplos en `configuracion-ejemplo/despliegue/` (contenedor sin privilegios, unidad de systemd, variables). En el contenedor de ejemplo `verificar` no funciona (no tiene Docker); la unidad no se probó en un servidor real.
```

### (b) Fila de `.sdd/INDICE.md`

```
| 2026-12-02-mcp-desplegable | MCP por HTTP con las revisiones con saludo (sin sesión), exposición explícita y guía de despliegue (H13) | borrador (implementada; **sin aprobar**) | mediano | ✅ | — | — | ✅ | 2026-12-02 |
```

### (c) Frases para `docs/ANFITRIONES.md` (sustituyen la línea «MCP por HTTP»)

- «**MCP por HTTP**: `fragua mcp --transporte http` atiende las revisiones del protocolo con saludo (sin sesión) y la sin estado 2026-07-28. Comprobado sin modelo, en la misma máquina: Gemini CLI 0.71.1 conecta (`gemini mcp list`) y Codex 0.172.0 lo arranca, lista y llama a `verificar` (`app-server`). La herramienta no arranca ese servidor: hay que tenerlo en marcha; por stdio lo arranca ella. El secreto HTTP nunca se escribe en un archivo.»
- «Los demás clientes por HTTP: sin probar. Para ponerlo en un servidor: `docs/DESPLIEGUE.md` (va detrás de un proxy TLS; sin OAuth).»

### Frases de otros documentos que cambian de verdad a falso

- `docs/ANFITRIONES.md:80`: «solo atiende la revisión sin estado 2026-07-28 y no conectó con Gemini CLI; lo comprobado es stdio» ya es falsa.
- `docs/PROBLEMAS-CONOCIDOS.md`, sección 6: M-5 («Sin autenticación») no vale para HTTP; M-7 («No probado con Claude Code ni con otros clientes») debe decir lo comprobado ahora con Gemini CLI y Codex. M-10 ya estaba desfasada (el código responde la revisión con saludo más reciente).
- `.sdd/especificaciones/2026-12-03-pruebas-por-anfitrion/verificacion.md` (hallazgo 2) y `2026-12-03-antigravity-y-mcp/verificacion.md` (hallazgo 1): son registro de su fecha; esta spec los cierra.
- La entrada de CHANGELOG de `2026-12-02-mcp-http` («solo la revisión sin estado») queda superada por la nueva.

## Archivos tocados que otros agentes podrían haber tocado

`cli/index.js` (ayuda y arranque de `mcp`), `core/instalacion/mcp-anfitrion.js` (un aviso y un comentario), `docs/servidor-mcp.md`, `docs/api-http.md`, `docs/mcp-verificar.md`, `docs/0-INDICE.md` (una fila). Nuevos: `core/mcp/acceso-http.js`, `docs/DESPLIEGUE.md`, `configuracion-ejemplo/despliegue/`, `tests/ayudas/pedir-mcp-http.js` y tres suites. `docs/DESPLIEGUE.md` se copia a `.sdd/docs/` como el resto (relevante para H15; no tiene enlaces fuera de `docs/`).
