---
id: 2026-11-29-turnos-multiproveedor
titulo: "Implementador por turnos con cualquier proveedor que converse con herramientas"
tamano: mediano
estado: borrador
creada: 2026-11-29
autor: humano
---

# Especificación: Implementador por turnos multiproveedor (Fase 6.2)

> **Estado: borrador, sin aprobar.** La aprobación es del dueño; ningún agente la marca. Origen: el barrido de auditoría dice que `implementador: turnos` «solo funciona con Anthropic» (`docs/configuration.md`) y `QUICK-START.md` pide solo `ANTHROPIC_API_KEY`.

## 1. Investigación: dónde está atado a Anthropic (conclusión)

**El acoplamiento de código ya no existe; lo que queda es documentación vieja y un comportamiento que no falla cerrado.**

Leído: `core/ciclo/turnos.js`, `core/ciclo/herramientas-coder.js`, `core/ciclo/config.js`, `core/ciclo/index.js` (`crearLlamador`, `_conversador`), `core/agent-registry.js` (`conversar`), `core/llm-providers/provider-interface.js` y los cuatro proveedores, `core/engine-cli.js`, `tests/proveedores-conformidad.test.js`, `tests/openai-conversar.test.js`, `tests/ollama-conversar.test.js`.

- El ciclo habla un formato **neutro** de mensajes (`{ rol, contenido }` con bloques `texto`, `uso_herramienta {id, nombre, entrada}`, `resultado_herramienta {idUso, contenido, esError}` y `opaco`). Cada proveedor traduce de y hacia su API dentro de su `conversar`. `turnos.js` y `herramientas-coder.js` no contienen ni una referencia a Anthropic. La interfaz (`admiteHerramientas`, `conversar`) está en `provider-interface.js`.
- `config.js` solo valida `implementador ∈ {bloque, turnos}`; no mira el proveedor.
- Los cuatro proveedores (Anthropic, OpenAI, Ollama, Gemini) y el de pruebas implementan `conversar`, y la batería de conformidad exige que quien declara `admiteHerramientas` pase los mismos casos (una herramienta, varias, argumentos mal formados, resultado con error, corte por longitud, rechazo, bloque opaco).
- Hasta hoy el ciclo de punta a punta (plan, pruebas rojas, turnos con herramientas, pruebas finales, gasto) solo estaba probado contra un servidor falso para **OpenAI** (`openai-conversar.test.js`); Gemini y Ollama solo tenían la batería de `conversar` suelto, no el ciclo.
- Restos reales de Anthropic como valor por defecto, que no impiden usar otro proveedor: el destino asumido `anthropic` cuando el ciclo se construye sin `destino` (`core/ciclo/index.js`, solo en pruebas o integraciones propias; `crearLlamador` siempre lo aporta) y `resolverClave`/`exigirProveedorUsable` que, con una configuración ilegible, caen a Anthropic (es la regla vieja «error claro de clave», no una elección de proveedor).
- **Lo que sí contradice el marco agnóstico y la constitución («no degradar en silencio»):** con `implementador: turnos`, si el proveedor elegido no admite herramientas (sin clave de OpenAI/Gemini, Ollama o un compatible que las rechaza, o un proveedor sin `conversar`), `modoImplementador` y el primer turno **caen al modo de bloque** con solo un evento `ciclo:implementador_sin_herramientas`. El usuario pidió el modo por turnos, no lo obtiene, y el ciclo sigue como si nada. No hay mensaje en pantalla ni código de salida propio.
- **Documentación falsa en ese nivel:** `docs/configuration.md` (fila `implementador`) dice «hoy solo con el proveedor `anthropic`» y `QUICK-START.md` presenta solo `ANTHROPIC_API_KEY`.

**Alcance real de esta fase:** no hay que rehacer el ciclo; el formato de mensajes ya es neutro. El recorte es (a) fallar cerrado y (b) pruebas de extremo a extremo con los tres servidores falsos, y (c) decir la verdad en los dos documentos.

## 2. Criterios de aceptación

- **CA-T01** Con `implementador: turnos` y cada uno de OpenAI, Ollama y Gemini (servidor falso local, sin red ni clave real), el ciclo completa la tarea de punta a punta (plan, pruebas, turnos con `buscar`/`editar`/`ejecutar_pruebas`, pruebas finales) con `estado.implementador === 'turnos'`, sin ninguna llamada de modo de bloque para el implementador y con el archivo editado en el proyecto.
- **CA-T02** Las llamadas a herramientas llegan con su nombre y entrada, y los resultados vuelven al modelo en el mismo orden: con OpenAI y Gemini cada resultado lleva el id de su llamada; con Ollama (que no tiene ids) vuelven en orden y marcados como error cuando lo son. Un argumento mal formado (OpenAI) vuelve como resultado con error y la conversación sigue.
- **CA-T03** El tope de gasto rige igual con cualquier proveedor: con un tope que se agota en medio de los turnos, la tarea queda en revisión por `presupuesto`, no se hace ninguna llamada más, y el gasto anotado coincide con los tokens del servidor falso y el precio del proveedor (Ollama, de la propia máquina, cuesta 0).
- **CA-T04** Firma de pensamiento: con Gemini, un bloque opaco (`thoughtSignature`) devuelto por el modelo en un turno vuelve intacto en la petición del turno siguiente. Con OpenAI y Ollama no se envía.
- **CA-T05** Fallar cerrado en el ciclo: con `implementador: turnos`, si el proveedor elegido no admite herramientas (no las declara, o el servidor las rechaza en el primer turno), la tarea **no** cae al modo de bloque ni a otro proveedor: queda en revisión con motivo `infraestructura`, un mensaje que nombra el proveedor y dice cómo seguir (elegir otro proveedor o `implementador: bloque`), y el evento `ciclo:implementador_sin_herramientas`. No se hace ninguna llamada de bloque al implementador. Con `implementador: bloque` (por defecto) nada cambia.
- **CA-T06** Fallar cerrado en la puerta de `forge run`/`forge resume`: antes de cualquier efecto, si `motor.implementador` (archivo o `FORGE_IMPLEMENTADOR`) es `turnos` y el proveedor elegido no declara `admiteHerramientas`, se lanza `ErrorSinHerramientas` (código `sin_herramientas`) y la orden termina con código de salida 11 (`SALIDA_SIN_HERRAMIENTAS`, exportado aparte de `SALIDA`), con un mensaje claro en español e inglés. No se elige otro proveedor.
- **CA-T07** Documentación: la fila `implementador` de `docs/configuration.md` y la clave de proveedor de `QUICK-START.md` dicen que el modo por turnos funciona con los proveedores que implementan `conversar` con herramientas, que solo Anthropic está probado con un modelo real y que OpenAI, Ollama y Gemini están probados contra un servidor falso, sin probar con el modelo real. Sin tocar el resto de la documentación (lo hace la Fase 4).

## 3. Decisiones y límites

- **Cambio de comportamiento declarado:** el aviso y caída a modo de bloque de ADR-21 (CA-006-02) se sustituye por fallo cerrado cuando el usuario pidió `turnos` expresamente. Quien no configura nada (`bloque`) no nota nada. Las pruebas `ciclo-turnos` (CA-006-02, `modoImplementador`) y `openai-conversar` («punto compatible que rechaza las herramientas») se actualizan a este comportamiento.
- No cambia la degradación por gasto a un modelo local sin herramientas (`presupuesto.degradar_a: local`): ahí el ciclo ya se detiene y pide revisión o sigue con las pruebas finales, como antes.
- No se inventan capacidades: un proveedor sin `conversar` con herramientas no se adapta; se rechaza.
- Fuera de alcance: ejecutar los tres proveedores con un modelo real; añadir precios; rediseñar los mensajes.

- **Pendiente del dueño del comando:** `commands/sdd.implementar.md` lista un código por cada valor de `SALIDA` (lo exige `tests/implementar-por-motor.test.js`). El 11 está fuera de `SALIDA` hasta que ese comando tenga su fila (rama de «sin herramientas»); mientras, el comando lo trata como «cualquier otro código: fallo», que es seguro.

## 4. Lo que NO está verificado

Solo Anthropic está probado con un modelo real. OpenAI, Ollama y Gemini lo están contra servidores falsos locales (`tests/fixtures/proveedores/servidor-falso.js`), cuyas respuestas siguen lo documentado de cada API, no una captura real. Un servicio real puede diferir (formas de error, firma de pensamiento de Gemini, soporte de herramientas según el modelo concreto de Ollama).
