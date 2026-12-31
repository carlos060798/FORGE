---
name: microtexto
description: "Escribe todos los textos de la interfaz (botones, títulos, vacíos, errores, confirmaciones y avisos) con la voz de la dirección elegida, con lista prohibida y errores en tres partes. Úsala cuando haya pantallas y falten sus textos, cuando la persona pida cambiar cómo habla la app, o antes de implementar una pantalla."
compatibility: "La comprobación sin modelo usa la CLI fragua (orden diseno comprobar microtexto); si aún no está, la skill da la revisión manual."
allowed-tools: Read Write
metadata:
  fragua-nivel: "medio"
---

# Microtexto

La voz del producto en cada botón, estado y error. Es lo que más delata una plantilla. La usa el agente `redactor-de-interfaz`; sin agentes aparte, el modelo principal.

## Entradas
`.sdd/diseno/brief.md` (tono, tú o usted), el campo «voz» de la dirección elegida y `.sdd/diseno/pantallas.md`.

## Pasos
1. **Tres reglas de voz** derivadas del campo «voz», cada una con un ejemplo SÍ y uno NO.
2. **Tabla** en `.sdd/diseno/microtexto.md` (plantilla `plantillas/diseno/microtexto.md`), una fila por elemento numerado con texto: `id | pantalla | elemento | texto | alternativa | regla`.
3. **Botones:** verbo + objeto, 4 palabras como máximo («Guardar nota», no «Aceptar»).
4. **Errores en tres partes:** qué pasó · qué sigue igual (o qué no se perdió) · qué hacer. Sin culpar a la persona («introdujiste mal») y sin humor.
5. **Vacíos:** qué es este sitio · la única acción.
6. **Confirmaciones de algo que no se deshace:** nombran la consecuencia («Borrar 3 notas. No se pueden recuperar.») y el botón repite el verbo.
7. **Accesibilidad del texto:** etiquetas visibles en los campos (no solo el texto de ejemplo dentro), enlaces que dicen adónde llevan (nunca «aquí»), y el estado nunca solo por color.
8. Comprueba con «diseno comprobar microtexto» de la CLI fragua. **Si la orden no existe** en tu instalación (la prepara otro carril), repasa a mano la lista de abajo y escribe al final de la tabla «revisado a mano, sin la orden».

## Lista prohibida
Se busca tal cual en los textos:
- `Bienvenido` (y sus variantes de género y número)
- `Haz clic aquí`
- `Ups`
- `Algo salió mal`
- `Enviar` solo, sin objeto
- `OK` solo
- `Lorem`
- signos `!` en errores

## Bueno y malo
- Bueno: «No se envió tu confirmación. El turno 047 no ha cambiado. [Reintentar]»
- Malo: «¡Ups! Algo salió mal. Inténtalo más tarde.»
- Bueno (vacío): «Aún no tienes notas. Escribe la primera: [Crear nota]»
- Malo (vacío): «No hay datos.»

## Prohibido
Cambiar el flujo, las pantallas o los colores; escribir fuera de `microtexto.md`; culpar a la persona.

## Salida
`.sdd/diseno/microtexto.md`. Quien implementa usa esos textos literalmente.
