---
spec_id: 2026-12-04-sdk-anthropic-opcional
fecha_verificacion: 2026-12-02
veredicto: CUMPLE_SALVO_CA-005  # spec en borrador
---

# Verificación: SDK de Anthropic opcional (C-10)

Pruebas: `tests/sdk-anthropic-opcional.test.js` (7). Vistas en rojo (falta la exportación) antes del código y en verde después.

| CA | Prueba | Estado |
|---|---|---|
| CA-001 | `dependencies` = solo `acorn`; `optionalDependencies` con el SDK; lockfile igual y `optional: true` en el SDK y sus 6 dependencias exclusivas (editado a mano: las reglas prohíben `npm install`) | verificado en los archivos; **no verificado** que `npm ci --omit=optional` instale sin él |
| CA-002 | recorrido de `core`, `cli`, `guardian`, `claude-hooks`, `scripts`, `ui`: ningún import estático ni `require` | verificado |
| CA-003 | clave + SDK ausente (cargador inyectado que lanza `ERR_MODULE_NOT_FOUND`): `ErrorSdkAusente` (`code: sdk_ausente`), bilingüe, con `npm install @anthropic-ai/sdk`, en `complete` y `conversar`; otro error de carga se propaga sin disfrazar | verificado (simulado; no se desinstaló el paquete de `node_modules`, que es compartido) |
| CA-004 | sin clave: `ErrorClaveAusente` en las dos vías, sin intentar cargar el SDK | verificado |
| CA-005 | ver abajo | **no cambiado, anotado** |

Pruebas cambiadas (el contrato cambia por esta spec): `tests/retiro-sqlite-wasm.test.js` (cuenta obligatorias + opcionales; su objeto es que no vuelva sqlite-wasm) y `tests/ciclo-turnos.test.js` (conversar sin clave ahora es `ErrorClaveAusente`, antes un `Error` genérico «falta el SDK o la clave»).

Pendiente: `run`/`resume` no traducen `ErrorSdkAusente` a un código propio; sale como error no capturado con su mensaje. Constitución: no se tocó.

## CA-005: modelos de OpenAI
El 2026-12-02 la página oficial https://developers.openai.com/api/docs/pricing (leída con una herramienta que resume con otro modelo) sigue listando `gpt-4o` (2,50 / 1,25 / 10,00 USD por millón) y `gpt-4o-mini` (0,15 / 0,075 / 0,60), los mismos precios que `core/precios.js`. También lista familias más nuevas (gpt-5.x, gpt-6.x). No se cambió el mapeo: los nombres siguen siendo válidos y con precio confirmado, elegir los equivalentes nuevos de cada nivel es decisión del dueño, y la lectura con resumen no basta para fijar identificadores exactos sin comprobarlos con una llamada (prohibida: de pago).
