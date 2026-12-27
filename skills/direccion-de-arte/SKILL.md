---
name: direccion-de-arte
description: "Crea tres direcciones visuales de la pantalla principal que difieren en lo que manda en la pantalla (eje dominante), no solo en el color: ficha de 13 campos, HTML sin red a móvil y escritorio, vacío y error. Úsala cuando haya brief.md y la idea tenga pantalla, antes de los bocetos, o cuando la persona diga «otra dirección», «más atrevido» o «no me convence»."
compatibility: "La comprobación sin modelo usa la CLI fragua (orden diseno comprobar); si aún no está, la skill da la revisión manual."
allowed-tools: Read Write
metadata:
  fragua-nivel: "alto"
---

# Dirección de arte

Tres conceptos visuales de la pantalla principal. Cada uno decide **qué es lo más grande**, cómo se compone, cómo suena y qué regla rompe. Sustituye a `elegir-direccion`, que solo repartía 5 bases por tipo de producto (y así dos productos del mismo tipo se veían iguales).

Lo hace el agente `director-de-arte`; sin agentes aparte, el modelo principal sigue estos pasos y **no** se critica a sí mismo (lo hace `critica-con-ojo-externo` en un turno nuevo).

## Entradas
- `.sdd/diseno/brief.md` (de `entrevista-de-diseno`) y `.sdd/diseno/referencias.md` si hay.
- La tarea principal de `.sdd/diseno/flujos.md`.
- `.sdd/diseno/huellas.json` si existe: direcciones anteriores que no se repiten.

## Pasos
1. **Tensión** en una línea: qué debe sentir la persona y qué la frena.
2. **Ejes.** Elige tres ejes dominantes distintos entre los siete de [references/ejes.md](references/ejes.md): dato, tiempo, objeto, persona, progreso, lugar, palabra. Lo que manda es lo más grande de la pantalla.
3. **Contraste entre direcciones.** Las tres difieren en al menos 4 de los 7 ejes de contraste (eje dominante, metáfora, fondo, familia tipográfica, forma, densidad, voz). Escríbelo en una tabla.
4. **Ficha** por dirección con los 13 campos de [references/ficha-direccion.md](references/ficha-direccion.md) (plantilla en `plantillas/diseno/ficha-direccion.md`). Un campo vacío, o con «moderno, limpio, intuitivo, elegante, profesional» solos, invalida la ficha.
5. **HTML** de la pantalla principal, `.sdd/diseno/direcciones/<letra>.html`, autocontenido:
   - móvil (360–390 px) primero y escritorio (1280 px);
   - secciones `data-estado="vacio"` y `data-estado="error"` con los textos reales del producto (y carga si tarda);
   - si dibujas un teléfono o una ventana alrededor, márcalo con `data-marco` (no es una tarjeta); un adorno que no hay que leer lleva `aria-hidden="true"`;
   - pares de texto de 4,5:1 o más, bordes de campo y foco de 3:1 o más (calcula, no adivines: skill `marca-desde-cero`);
   - si algo se mueve, bloque `@media (prefers-reduced-motion: reduce)` que lo detiene;
   - ninguna URL externa (ni fuentes, ni imágenes, ni scripts); letra de la pila del sistema o una fuente libre ya en el proyecto.
6. **Comprobación sin modelo:** «diseno comprobar direcciones» de la CLI fragua. Si falla, corrige; tras dos intentos, guarda y marca «no supera: motivo». **Si la orden no existe** en tu instalación (la está preparando otro carril), revisa a mano la lista de abajo y escribe en la ficha «comprobación manual, sin la orden».
7. Pasa a `critica-con-ojo-externo` y luego a `presentar-diseno`.

## Lista que se revisa (M1–M11)
| Id | Qué | Cómo a mano |
|---|---|---|
| M1 | Ficha completa | los 13 campos con contenido propio |
| M2 | Contraste | cada texto ≥ 4,5:1 (3:1 si es grande), también el heredado; bordes y foco ≥ 3:1 |
| M3 | Composición distinta | en grises, ¿las tres se distinguen? Rejilla, elemento mayor y su posición |
| M4 | Ejes | ≥ 4 de 7 distintos entre cada par |
| M5 | Lista negra | sin degradado violeta-azul, tarjetas en tarjetas, una sola sombra para todo, icono en baldosa en cada título, una sola familia y un solo radio para todo |
| M6 | Distancia a las bases | no se parece a `design-systems/*` ni a una huella anterior |
| M7 | Estados | hay `data-estado="vacio"` y `"error"` |
| M8 | Microtexto | ningún texto de la lista prohibida de `microtexto` ni de relleno («click here», «get started», lorem) en la pantalla |
| M9 | Sin red | ninguna `http(s):`, `@import` ni `url(` externa |
| M10 | Movimiento | si hay `animation` o `transition`, hay `prefers-reduced-motion` |
| M11 | Desborde | a 360 y 390 px nada sobresale; sin navegador se marca «sin comprobar» |

Lo que no se puede comprobar así queda para la persona: la elección y la prueba de 5 segundos (`presentar-diseno`).

## Prohibido
- Usar `design-systems/*` como plantilla: son contraejemplos de los que alejarse.
- «Hero + 3 tarjetas»; tres direcciones que son la misma maqueta con otra paleta.
- Marcas, logotipos, productos o fuentes propietarias; imágenes de terceros.
- Puntuar o elogiar tu propio trabajo.

Ejemplos bueno y malo en [references/ejemplos.md](references/ejemplos.md).

## Salida
`.sdd/diseno/direcciones/{a,b,c}.md` y `{a,b,c}.html`, la tabla de ejes y una línea por dirección: «A: <nombre> — manda <eje>».
