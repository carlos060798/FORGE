# Verificación: el servidor MCP por red cumple la revisión vigente del protocolo

> Autoevaluación de Claude, 2026-12-05. Sin revisión independiente. La spec sigue en borrador.

| Criterio | Estado | Prueba o nota |
|---|---|---|
| CA-001-01 a CA-001-03 (versión) | cumple | `tests/mcp-http-conforme.test.js`, grupo R001 |
| CA-002-01 y CA-002-02 (cabeceras) | cumple | grupo R002 |
| CA-003-01 a CA-003-04 (métodos, mensajes y sesiones) | cumple | grupo R003 |
| CA-004-01 a CA-004-03 (suscripciones) | cumple | grupo R004; las señales de vida se prueban con un intervalo corto. A mano, con el intervalo real, el flujo seguía abierto a los 70 s y terminó con su respuesta final al detener el servidor |
| CA-005-01 y CA-005-02 (desconexión) | cumple | grupo R005; con la herramienta `verificar`, usando una verificación falsa. No se probó que se detenga un contenedor real |
| CA-006-01 y CA-006-02 (acceso y stdio) | cumple | grupo R004, y los archivos `tests/mcp-*.test.js` anteriores sobre stdio, exposición y saludo |
| CA-007-01 (documentación) | cumple | `docs/servidor-mcp.md`, «Conformidad con la revisión 2026-07-28» |

## Fuentes

Leídas el 2026-12-05. La página de versiones marca 2026-07-28 como vigente: <https://modelcontextprotocol.io/specification/versioning>. El resto de direcciones está en `docs/servidor-mcp.md`.

## Pasada con herramientas oficiales, fuera de la suite

Windows 11, Node 24.20.0, paquetes instalados en una carpeta temporal, sin añadirlos al repositorio.

Suite `@modelcontextprotocol/conformance` 0.2.0-alpha.12 (preliminar), a través de un intermediario local que solo añade el secreto, con herramientas de prueba:

| Escenario | Antes | Después |
|---|---|---|
| `server-initialize` | 2/2 | 2/2 |
| `ping` | 2/2 | 2/2 |
| `tools-list` | 3/3 | 3/3 |
| `tools-call-simple-text` | 2/2 | 2/2 |
| `tools-call-error` | 2/2 | 2/2 |
| `dns-rebinding-protection` | 2/2 | 2/2 |
| `server-stateless` | 13/28 | 24/28 |
| `caching` | 4/7 | 4/7 |
| `http-header-validation` | 9/9, con 5 avisos | 14/14 |

Las 4 comprobaciones que faltan en `server-stateless` piden herramientas de diagnóstico (capacidades no declaradas, `input_required`, registro) y las 3 de `caching` piden recursos y plantillas; este servidor no tiene ninguna de esas funciones. `server-session-lifecycle` no aplica y `server-sse-multiple-streams` da un aviso, por no haber sesiones. No se ejecutó la suite completa.

En la última pasada, una ejecución de `server-initialize` (la primera de la tanda) agotó el límite de 40 s sin escribir nada. Ocho repeticiones seguidas pasaron en 5 a 7 s. La causa no se confirmó.

La prueba del repositorio con el cliente oficial por stdio (`tests/mcp-e2e.test.js`, CA-004-06), que se omite sin el paquete, se ejecutó con `FORGE_MCP_SDK` apuntando a `@modelcontextprotocol/sdk` 1.32.2 y pasó.

Clientes oficiales: `@modelcontextprotocol/client` 2.4.0 y `@modelcontextprotocol/sdk` 1.32.2, por HTTP y por stdio, sin fallos (detalle en `docs/servidor-mcp.md`).

## Límites

- Sin Docker, sin modelo, sin proxy intermedio, sin Linux ni macOS; todo en la misma máquina.
- Gemini CLI y Codex no se volvieron a probar después del cambio.
- La suite del repositorio no ejecuta las herramientas oficiales: una regresión que solo ellas vieran no se detecta sola.
- La lista de lo no cubierto de la especificación (OAuth, `Accept`, `Mcp-Param-*`, `-32021`, flujos en `tools/call`, recursos y prompts, lotes, transporte HTTP+SSE antiguo) está en `docs/servidor-mcp.md`.
- No se ejecutó la suite completa del repositorio en esta rama; solo archivos concretos.
