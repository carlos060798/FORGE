---
name: wireframe-mvp
description: "Dibuja un boceto en grises de cada pantalla del MVP, a dos anchos (360 y 1280 px), con elementos numerados, estados vacío y error, heredando la rejilla y la jerarquía de la dirección elegida. Úsala cuando haya flujos y una dirección elegida y falten los bocetos, o cuando la persona pida cambiar una pantalla."
compatibility: "Requiere la CLI fragua, con la que lee las guías del paquete. La revisión posterior la hace la skill critica-con-ojo-externo."
allowed-tools: Read Write Bash
metadata:
  fragua-nivel: "medio"
---

# Bocetos del MVP

Un boceto por **cada pantalla** del MVP, en grises: la persona juzga el orden y la composición, no el color. Los grises son de color, no de composición: el boceto usa la rejilla, el eje dominante y la escala tipográfica de la dirección elegida.

## Entradas
- `.sdd/diseno/flujos.md` (skill `diagramas`) y `.sdd/diseno/pantallas.md` (tabla pantalla → tarea → criterios).
- La dirección elegida: `.sdd/diseno/decision.md` y `.sdd/diseno/direcciones/<letra>.md`.
- Si no hay dirección (ruta técnica con DESIGN.md propio), el `DESIGN.md` del proyecto.
- Guía de lo genérico: `$(fragua ruta-paquete)/craft/anti-ai-slop.md`.

## Pasos
1. Por pantalla, nombre = verbo + objeto («Confirmar turno»). Lista lo que la persona necesita saber en orden: ese orden es la jerarquía.
2. Copia `plantillas/diseno/boceto.html` a `.sdd/diseno/pantallas/NN-verbo-objeto.html`.
3. Dibuja los **dos anchos**: 360 px (móvil, primero) y 1280 px (escritorio), en la misma página.
4. Numera cada elemento con `data-n="1"`, `data-n="2"`… y anota en `pantallas.md` qué hace y qué criterio `C-NN` cumple.
5. Dibuja los estados: `data-estado="vacio"` y `data-estado="error"` en cada pantalla que cargue o guarde datos, y `data-estado="carga"` si tarda.
6. Mecánica de la skill `interfaz-base`: un solo `h1`, etiquetas en los campos, objetivos de 44 px en móvil, orden de foco igual al visual.
7. Ninguna URL externa. Sin lorem: textos reales o los de `microtexto.md` si ya existe.
8. Comprueba con «diseno comprobar pantallas» de la CLI fragua. Si la orden no existe en tu instalación, revisa a mano que cada pantalla tiene sus dos anchos, sus estados y una nota por elemento, y dilo.

## Prohibido
- Bloques de plantilla como unidad («hero», «card grid»), colores nuevos, decisiones de stack.
- Más de 7 pantallas en el MVP sin que la persona firme ese alcance.

## Salida
`.sdd/diseno/pantallas/*.html` y `pantallas.md` al día. Después: `critica-con-ojo-externo` y `presentar-diseno`.
