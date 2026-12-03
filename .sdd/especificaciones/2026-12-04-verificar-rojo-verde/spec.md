---
id: 2026-12-04-verificar-rojo-verde
titulo: "verificar comprueba rojo y verde en la misma ejecución, y solo entonces el nivel de garantía puede ser «aislado»"
tamano: mediano
estado: borrador
creada: 2026-12-02
autor: humano  # redactada por Claude (equipo de verificación); la aprobación es del dueño
etiquetas: [verificar, garantia, evidencia, brecha-C-04]
---

# Especificación: rojo y verde en la misma verificación

## Contexto
Brecha C-04; CA-002-03 y CA-003-03 de `2026-11-27-nivel-de-garantia-en-evidencia`. El nivel «aislado» exige que el rojo→verde se haya comprobado en la misma ejecución. Hoy `verificar` solo ejecuta las pruebas sobre el código actual, así que su techo es «local». Que unas pruebas pasen no demuestra que comprueben el cambio: pueden pasar también sin él.

## Criterios de aceptación
- **CA-001**: Con una opción explícita que nombra una referencia de la historia, `verificar` ejecuta, en el mismo aislamiento y en la misma orden, las pruebas actuales dos veces: sobre el código actual (verde) y sobre una copia temporal en la que el código de producción cambiado desde la referencia vuelve a su versión de la referencia y el código de producción nuevo se quita (rojo). Las pruebas y su configuración no se revierten. El proyecto real no se modifica. (P1)
- **CA-002**: El rojo cuenta solo si las pruebas **fallan** (no por infraestructura, ni por tiempo, ni por no encontrar pruebas). Si pasan, o no hay ningún archivo de producción cambiado, o no se pudo reconstruir alguno, el rojo→verde no queda comprobado y, como se pidió de forma explícita, el veredicto es fallo con un motivo que lo explica. (P1)
- **CA-003**: El resultado incluye un bloque legible por máquina con: referencia, archivos revertidos, archivos quitados, categoría del rojo y si quedó comprobado; el texto para la persona lo muestra. (P1)
- **CA-004**: Con `--registrar`, el hecho «rojo→verde comprobado» lo aporta el propio verificador al registro, no el resultado ni el proyecto ni una opción; con aislamiento y sin otras rebajas, el nivel es G2. Sin la opción, el techo sigue siendo G1. (P1)
- **CA-005**: La opción se rechaza sin ejecutar nada si la referencia no es válida, y no se combina con el modo de solo lectura. (P2)

## Fuera de alcance
- Restaurar archivos de producción borrados desde la referencia (se documenta como límite).
- Rojo→verde del ciclo de `run` (ya tiene el suyo).
