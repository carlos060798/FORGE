---
name: interfaz-base
description: "Estándar mínimo comprobable de UI/UX para cualquier pantalla: accesibilidad WCAG 2.2 nivel AA, estados vacío, carga y error, móvil primero, teclado y foco, movimiento reducido y contraste, cada criterio con cómo se comprueba (script, navegador o persona). Úsala antes de bocetar o implementar una pantalla, al revisarla, y cuando haya que informar qué se comprobó y qué no."
compatibility: "Las guías ampliadas se leen del paquete con la CLI fragua (ruta-paquete). Las filas de navegador necesitan uno disponible; si no, quedan para revisión humana."
allowed-tools: Read
metadata:
  fragua-nivel: "medio"
---

# Interfaz base

La mecánica que toda pantalla cumple, sea cual sea su dirección de arte. El criterio estético está en `direccion-de-arte` y `microtexto`; esto es lo que se **comprueba**.

Lista completa, con umbral y cómo se comprueba cada fila: [references/lista-comprobable.md](references/lista-comprobable.md).

## Los seis frentes
1. **Accesibilidad, WCAG 2.2 nivel AA** como suelo. Criterios citados por número; el texto de la norma no se copia.
2. **Estados:** cada pantalla que carga o guarda datos tiene vacío (qué es este sitio · la única acción), carga (qué se ve mientras llega; sin saltos de diseño al terminar) y error (qué pasó · qué sigue igual · qué hacer). El éxito se confirma con texto, no solo con color.
3. **Móvil primero:** se diseña a 360 px y se amplía. Nada se sale del ancho a 320 px (1.4.10). Objetivos táctiles de 44×44 px en móvil (el mínimo de la norma es 24×24, 2.5.8). Zoom permitido: nunca `user-scalable=no`.
4. **Teclado:** todo se alcanza y se usa con teclado, en el orden visual (2.1.1, 2.4.3); foco siempre visible y no tapado por cabeceras fijas (2.4.7, 2.4.11); sin trampas de foco; los diálogos devuelven el foco al cerrarse; `<button>` para acciones y `<a>` para ir a otro sitio.
5. **Movimiento reducido:** toda `animation` o `transition` tiene su `@media (prefers-reduced-motion: reduce)` que la detiene o la cambia por un fundido corto; nada parpadea más de 3 veces por segundo (2.3.1).
6. **Contraste:** texto 4,5:1 (texto grande 3:1) (1.4.3); bordes de campo, foco e iconos que informan 3:1 (1.4.11). Se calcula (skill `marca-desde-cero`), no se estima.

## Además
- `lang` en `<html>`, `<title>` propio por pantalla, un solo `h1` y encabezados sin saltos.
- Cada campo con etiqueta visible; errores de formulario junto al campo y anunciados (`aria-describedby`, `role="alert"` con moderación).
- Imágenes con `alt` (vacío si son decorativas); iconos sin texto con nombre accesible.
- Estado nunca solo por color (1.4.1).
- Texto que aguanta el espaciado ampliado sin cortarse (1.4.12) y el zoom al 200 %.
- Rendimiento percibido: la acción principal responde en menos de 100 ms con alguna señal; si tarda más de 1 s, estado de carga.

## Lo genérico
Los rasgos de plantilla que la comprobación busca sin modelo, con su porqué: [references/lista-negra.md](references/lista-negra.md).

## Cómo se informa
Nunca «accesible» ni «cumple la norma» como afirmación. Siempre: «pasa N de M comprobaciones automáticas; K quedan para revisión humana», con la lista de lo pendiente. Las filas [H] solo las da por buenas una persona.

## Cuándo se comprueba
- Al bocetar (`wireframe-mvp`): filas de estructura y estados.
- Al presentar (`presentar-diseno`): lo pendiente va a la sección «Lo que falta revisar».
- Al implementar y verificar: todas. Si el anfitrión tiene navegador sin interfaz, las filas [N]; si no, quedan para la persona.

## Guías ampliadas
Las guías anteriores siguen en el paquete y amplían esta lista: `$(fragua ruta-paquete)/craft/accessibility-baseline.md`, `color.md`, `typography.md` y `anti-ai-slop.md` en la misma carpeta.
