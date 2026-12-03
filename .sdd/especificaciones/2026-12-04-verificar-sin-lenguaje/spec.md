---
id: 2026-12-04-verificar-sin-lenguaje
titulo: "Verificar un proyecto sin lenguaje cubierto da un resultado propio, no «tus pruebas fallan»"
tamano: pequeño
estado: borrador
creada: 2026-12-02
autor: humano  # redactada por Claude (equipo de verificación); la aprobación es del dueño
etiquetas: [verificar, falla-cerrado, mensajes, brecha-C-09]
---

# Especificación: verificar sin lenguaje cubierto

## Contexto
Brecha C-09 del plan maestro (2026-12-02). Hoy, si el proyecto no tiene un lenguaje que el verificador aislado cubra (ningún manifiesto reconocido, o un lenguaje detectado sin imagen de aislamiento), el resultado es «FALLA: las pruebas no pasan» con el código de fallo. La persona entiende que sus pruebas fallan cuando en realidad no se ejecutó nada.

## Criterios de aceptación
- **CA-001**: Sin lenguaje reconocido, el resultado tiene un veredicto propio `no_verificable`, distinto de `falla`, y el texto para la persona empieza por «NO VERIFICABLE» y dice que no se ejecutó nada. (P1)
- **CA-002**: El motivo explica qué falta: el lenguaje detectado (o que no se detectó ninguno), los lenguajes cubiertos y qué archivo añadir para que se reconozca. Si el proyecto es un sitio estático, remite a `fragua comprobar-sitio`. (P1)
- **CA-003**: El código de salida es 5 («sin ejecutor para el lenguaje», el mismo significado que en `run` y `resume`), distinto de 1 (falla) y de 4 (sin aislamiento), y está en la tabla de códigos de la referencia de la línea de órdenes. (P1)
- **CA-004**: No se llama al aislamiento ni se ejecuta nada, tampoco cuando se pasa un comando de pruebas explícito. (P1)
- **CA-005**: Con `--registrar` no se escribe evidencia: no hubo verificación. (P2)

## Fuera de alcance
- Añadir ejecutores o imágenes para más lenguajes.
