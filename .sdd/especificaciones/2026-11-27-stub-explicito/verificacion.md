---
spec_id: 2026-11-27-stub-explicito
fecha_verificacion: 2026-11-28
veredicto: PARCIAL  # CA-001, CA-002 y CA-003-02/03 con prueba; faltan la salida legible de CA-003-01 y CA-003-04; spec pendiente de ratificar
---

# Verificación: 2026-11-27-stub-explicito

## Veredicto: **PARCIAL**

Pruebas en `tests/stub-explicito.test.js` (18 pruebas) y dos pruebas existentes cuyo contrato cambia por esta spec (`tests/cache-prompts.test.js`, `tests/ciclo-turnos.test.js`: antes exigían el texto `[stub-anthropic]`, ahora exigen el error). Nota honesta: las pruebas se escribieron antes del código y la primera ejecución falló por las exportaciones que faltaban; no se observó cada aserción en rojo por separado.

## Criterios de aceptación

| CA | Test | Estado |
|---|---|---|
| CA-001-01 | `exigirProveedorUsable` (anthropic por defecto, anthropic, openai y gemini sin clave); por proceso `run` y `resume` salen con 6, sin «Docker» ni «Motor: ciclo» y sin cambiar `.sdd/` | verificado |
| CA-001-02 | `AnthropicProvider.complete sin clave` lanza `ErrorClaveAusente` | verificado |
| CA-001-03 | `Ollama sin clave no cambia` (la puerta no lanza) | verificado en la puerta; el resto del flujo de Ollama no se ejecutó |
| CA-001-04 | `SALIDA.CLAVE_AUSENTE === 6`, sin repetidos; la decisión es `instanceof ErrorClaveAusente` | verificado |
| CA-002-01 | `--proveedor stub` pasa la puerta (llega al runner, salida 5) | verificado |
| CA-002-02 | `FORGE_LLM_PROVIDER=stub` y `FRAGUA_LLM_PROVIDER=stub` siguen aceptándose; pruebas existentes que usan el stub ejecutadas (ver informe) | verificado en lo ejecutado; no se corrió la suite completa |
| CA-002-03 | `llm.provider: stub` solo en el archivo: `ErrorStubNoPedido`; por proceso se detiene y menciona `--proveedor stub` | verificado |
| CA-002-04 | Banner `SIN MODELO REAL / NO REAL MODEL` al inicio y, vía `process.on('exit')`, al terminar (al menos 2 apariciones, también con salida de error) | verificado |
| CA-003-01 | `construirInforme` con proveedor `stub` (y alias `test`, mayúsculas, en cualquier posición): campo `sin_modelo_real: true` dentro del sello y `proveedor: 'stub'` | parcial: campo y proveedor verificados; **la salida legible con la marca en la primera línea no está hecha** |
| CA-003-02 | Prueba de propiedad: toda lista de modelos con stub produce la marca; sin stub no se añade | verificado |
| CA-003-03 | `omitidos.garantia = 'no apta como evidencia…'` cuando hay stub. No existe todavía el esquema de niveles de garantía | verificado en lo que la spec pide hasta que exista `nivel-de-garantia-en-evidencia` |
| CA-003-04 | – | **no hecho**: no se trazó dónde se escribe la salida del agente (el relleno de Anthropic ya no se puede producir; el texto `[stub] …` del proveedor de pruebas no se rastreó). El banner cubre la consola, no los artefactos |

## Decisiones tomadas por delegación (pendientes de ratificar)

- Opción explícita: **`--proveedor <nombre>`** en `run` y `resume`; el entorno del usuario (`FRAGUA_LLM_PROVIDER` / `FORGE_LLM_PROVIDER`) también basta. La opción manda sobre el entorno (nuevo `fijarVariable` en `claude-hooks/shared/entorno.js`: quita las dos formas y deja `FRAGUA_`).
- Código de salida del error de clave: **6** (distinto de 0, 1, 3, 4 y 5). El stub pedido solo por el archivo del proyecto sale con 1 (`err`), como un nombre de proveedor desconocido.
- Campo de la evidencia: **`sin_modelo_real: true`**, presente solo cuando hay stub (no se añade `false` al resto para no cambiar el sello de la evidencia existente). Banner: `SIN MODELO REAL / NO REAL MODEL`.
- `llm.provider: stub` en el archivo del proyecto: **se rechaza** (propuesta de la spec).

## No hecho / dudas

- Nadie pasa hoy `modelos` a `registrarVerificacion` (`forge verificar` no llama a ningún modelo; el ciclo verificado no registra evidencia con modelos): la marca está en el constructor de la cadena, pero ningún camino real la dispara todavía. Cablear el ciclo queda pendiente.
- `OpenAIProvider` y `GeminiProvider` no se revisaron en su `complete`: la puerta de `run`/`resume` los cubre, pero RF-002 («todas las vías») solo está probado para Anthropic.
- Otras entradas que llaman al modelo (MCP, API HTTP: `core/mcp/`, `core/api*`) no se revisaron y pueden no pasar por la puerta (asunción [NECESITA_ACLARACION] de la spec).
- `resolverClave` se conserva (lo usa `tests/motor-proveedor-neutral.test.js`); su aviso de «modo stub» queda inalcanzable en `run` porque la puerta lo detiene antes, y `resume` sigue descartándolo.
