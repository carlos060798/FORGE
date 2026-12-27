---
version: alpha
name: <nombre del producto>
colors:
  fondo: "#FAF7F2"
  superficie: "#FFFFFF"
  texto: "#1F2A37"
  texto-secundario: "#5B6472"
  acento: "#B4471F"
  texto-sobre-acento: "#FFFFFF"
  borde-campo: "#8A6F5C"
  foco: "#1F2A37"
  error: "#A3261B"
  exito: "#2F6F5E"
typography:
  principal: "system-ui, sans-serif"
  apoyo: "ui-serif, Georgia, serif"
  cuerpo: 16px
  ratio: 1.25
  interlineado: 1.5
spacing:
  base: 4px
  escala: [4, 8, 12, 16, 24, 32, 48]
rounded:
  control: 8px
  contenedor: 12px
contrast-pairs:
  - [texto, fondo, 4.5]
  - [texto, superficie, 4.5]
  - [texto-secundario, fondo, 4.5]
  - [texto-sobre-acento, acento, 4.5]
  - [acento, fondo, 4.5]
  - [borde-campo, fondo, 3]
  - [foco, fondo, 3]
fonts:
  - familia: "system-ui"
    licencia: "del sistema"
    url-licencia: ""
---

# DESIGN.md — <nombre del producto>

<!-- Fuente de verdad visual del proyecto (skill design-md). Lo escribe marca-desde-cero a partir de la dirección elegida
     (direccion-de-arte); lo leen desarrollador-frontend y la comprobación del sitio. Los tokens van en el bloque de arriba;
     aquí, la prosa que explica cómo se usan. Valida con «diseno comprobar todo» de la CLI fragua (si la orden no existe, a mano: skill design-md). -->

## Resumen (Overview)
<Concepto de la dirección elegida en 2 frases. Eje dominante. Para quién.>

## Colores (Colors)
<Papel de cada color. Qué nunca se hace con él (p. ej. «el acento no se usa en textos largos»). Pares medidos: ver `contrast-pairs`.>

## Tipografía (Typography)
<Familias y por qué; escala con su ratio; cifras tabulares o proporcionales; cuerpo mínimo 16 px.>

## Composición (Layout)
<Rejilla en móvil (360) y en escritorio (1280); ancho máximo de lectura; ritmo de espacios con la escala.>

## Elevación y profundidad (Elevation & Depth)
<Cuántos niveles y cuándo; si no hay sombras, dilo.>

## Formas (Shapes)
<Radios de control y de contenedor; bordes; la firma visual de la dirección.>

## Movimiento (Motion & Micro-interaction)
<Qué se mueve, cuánto dura y qué pasa con prefers-reduced-motion: reduce. O «ninguno, porque…».>

## Voz y contenido (Voice & Content Strategy)
<Ficha de 6 líneas: tú o usted; frases de 20 palabras como máximo; botones verbo + objeto; errores en tres partes; exclamaciones; tres ejemplos así sí / así no.>

## Componentes (Components)
<Botón principal, secundario, campo, aviso, vacío, error y carga: qué tokens usa cada uno y sus estados (normal, foco, pulsado, desactivado).>

## Sí y no (Do's and Don'ts)
- Sí: <…>
- No: tarjetas dentro de tarjetas, degradado violeta-azul, una sola sombra para todo, estado indicado solo por color.
