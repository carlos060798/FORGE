# Verificación: paso de revisión y de seguridad en el ciclo verificado

> Autoevaluación de Claude, sin revisión independiente. Fecha: 2026-12-05.

## Qué se ejecutó

- `tests/revision-en-el-ciclo.test.js`: en rojo antes de la implementación (18 de 19 fallaban: módulos inexistentes, el grafo daba éxito sin revisar y el esquema no admitía el campo; la que pasaba comprueba que sin sección nada cambia) y en verde después.
- Las pruebas de ciclo completo usan la línea de órdenes real con el proveedor de pruebas y las pruebas del proyecto corriendo en el equipo (`pruebas_en: equipo`), sin Docker.

## Criterios

| Criterio | Cómo se comprobó |
|---|---|
| CA-001-01 a CA-001-03 | configuración y grafo por unidad; ciclo completo sin sección: las mismas tres llamadas |
| CA-002-01, CA-002-02 | respuestas fabricadas: no JSON, claves de más, severidad desconocida, líneas no enviadas, repetidos |
| CA-002-03 | cambio construido sobre archivos temporales: líneas numeradas, secreto de formato conocido oculto, binario y archivo grande omitidos |
| CA-003-01 a CA-003-04 | grafo por unidad y ciclo completo: hallazgo crítico termina bien; `exigir` pausa; `continuar` y `aceptar` |
| CA-004-01 a CA-004-03 | nodo con un llamador falso de un proveedor de pago: tope propio, tope de sesión, reintento y no repetir lo completo |
| CA-005-01, CA-005-02 | salida de `run` y `status`, suceso `ciclo:revision` sin el texto de los hallazgos, estado validado contra el esquema publicado |

## Límites

- **Sin modelo real.** No se sabe si un modelo respeta el formato, cuánto encuentra, cuánto inventa ni cuánto cuesta de verdad.
- La estimación previa del tope propio cuenta la entrada del cambio y del contrato; no cuenta el perfil del agente ni la salida. Una llamada iniciada puede pasarse.
- Si el proceso se corta durante la revisión, las respuestas ya recibidas salen del diario; no hay una prueba de corte real para este paso.
- No se ejecutó con Docker.
- La redacción reconoce formatos de secreto conocidos, no todos.
- El panel (`fragua ui`) no muestra la revisión.
- Una tarea que una persona acepta desde otra pausa (por ejemplo, pruebas débiles) no pasa por la revisión.
- Del puerto de ADR-31 solo existe lo que usa este paso: no hay motores externos ni revisión en la integración continua.
