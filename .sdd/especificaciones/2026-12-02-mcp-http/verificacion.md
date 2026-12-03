# Verificación: servidor MCP por Streamable HTTP

> Estado: verificación sin aprobar. La spec sigue en borrador: la aprobación es del dueño.
> Fecha: 2026-12-02. Equipo: Windows 11, Node 24, Git Bash. Rama `tmp/fase-c` (desde `tmp/fase-b`).

## Criterios

| Criterio | Estado | Evidencia |
|---|---|---|
| CA-001-01 `POST /mcp` responde 200 con el JSON-RPC del servidor (`resultType` incluido) | **Tiene prueba** | `tests/mcp-http.test.js` R001; en rojo antes del código (el módulo `core/mcp/transporte-http.js` no existía) |
| CA-001-02 notificación → 202 sin cuerpo | **Tiene prueba** | misma suite |
| CA-001-03 `Mcp-Method` y `Mcp-Name` deben venir y coincidir | **Tiene prueba** | misma suite (vacías, distintas, ausentes) |
| CA-001-04 `initialize` y peticiones sin `_meta` sin estado → 400 con error JSON-RPC que nombra 2026-07-28 | **Tiene prueba** | misma suite; error `-32022` (`ERR.VERSION`) |
| CA-001-05 405/404/415/413/400 `-32700` | **Tiene prueba** | misma suite. Hallazgo durante la implementación: responder antes de leer el cuerpo dejaba un socket a medio leer que el cliente reutilizaba y recibía `ECONNRESET`; las respuestas tempranas llevan `Connection: close` |
| CA-002-01 401 sin secreto o con otro, también en rutas inexistentes; `WWW-Authenticate: Bearer` | **Tiene prueba** | misma suite R002; comparación en tiempo constante (`timingSafeEqual`) |
| CA-002-02 `Origin` → 403; `Host` ajeno → 403; `Host` repetido → 400 | **Tiene prueba** / **parcial** | `Origin` y `Host` ajeno con prueba; `Host` repetido implementado (`rawHeaders`) y sin prueba propia (el cliente de Node no permite enviarlo dos veces; `tests/api-http*.test.js` cubre la misma comprobación en `fragua api`) |
| CA-002-03 secreto aleatorio de 64 hex o `FRAGUA_MCP_TOKEN` ≥ 16 sin espacios; una línea JSON al arrancar | **Tiene prueba** / **a mano** | la prueba cubre el secreto; la línea JSON de la CLI se comprobó a mano arrancando `node cli/index.js mcp --transporte http --port 0` y leyendo `{"url","token"}` (token de 64 hex), 401 sin secreto, 403 con `Origin`, 400 con `initialize` |
| CA-003-01 `--transporte http` fija `verificacion` y rechaza `completo`/`guardian` | **Tiene prueba** | misma suite R003 (`leerArgumentosMcp`); a mano: `fragua mcp --transporte http --perfil completo` sale con 1 y el motivo |
| CA-003-02 sin `--transporte` es stdio y nada cambia; valores malos no arrancan | **Tiene prueba** | misma suite; `tests/mcp-argumentos.test.js` adaptada (el resultado lleva ahora `transporte: 'stdio'`); `tests/mcp-*.test.js` siguen verdes (147 pruebas) |
| CA-003-03 cupos, tiempos e interruptor rigen igual por HTTP | **Por construcción, sin prueba propia** | el transporte usa `herramientasDelPerfil` de `core/mcp/servidor.js`, la misma función que stdio (`crearHerramientaVerificar` con sus límites); no se añadió una prueba que agote un cupo por HTTP |
| CA-004-01 `docs/servidor-mcp.md`: transporte, alcance, proxy TLS, OAuth 2.1 como límite | **Hecho** | sección «Transporte HTTP (desplegable)»; nota cruzada en `docs/api-http.md`; CHANGELOG |

## Suites ejecutadas

`tests/mcp-*.test.js` (incluida la nueva): 147 pruebas, 144 pasan, 0 fallan, 3 saltadas. `npm run typecheck`: 0 errores. La suite completa corre sobre esta rama antes de proponer la fusión; su resultado se anota en `docs/ESTADO-ACTUAL.md` y en el informe de la auditoría.

## Lo que no se puede probar aquí

El cliente oficial del SDK de MCP en la revisión 2026-07-28 por HTTP (no se instaló; el cliente de las pruebas sigue la especificación al pie de la letra), un proxy TLS real delante, y un cliente MCP de otra herramienta (Cursor, Codex, Gemini…) hablando con este transporte. Fuera de alcance por la spec: OAuth 2.1, TLS propio, escuchar fuera de `127.0.0.1`, los otros dos perfiles por red.
