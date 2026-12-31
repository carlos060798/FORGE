---
version: alpha
name: Herramienta tecnica
colors:
  fondo: "#FFFDF8"
  superficie: "#F3F1EA"
  texto: "#201E1A"
  texto-secundario: "#57534A"
  acento: "#0A6B5E"
  texto-sobre-acento: "#FFFFFF"
  borde-campo: "#6F6A5F"
  foco: "#8A3B00"
  error: "#A32020"
  exito: "#2C6B22"
colors-dark:
  fondo: "#0E1412"
  superficie: "#18211E"
  texto: "#E6F1ED"
  texto-secundario: "#9FB5AD"
  acento: "#4FD1B5"
  texto-sobre-acento: "#0E1412"
  borde-campo: "#6E867E"
  foco: "#FFB86B"
  error: "#FF8F8F"
  exito: "#8FD67A"
typography:
  principal: "ui-monospace, monospace"
  apoyo: "system-ui, sans-serif"
  cuerpo: 16px
  ratio: 1.2
  interlineado: 1.5
spacing:
  base: 4px
  escala: [2, 4, 6, 8, 12, 16, 20, 24, 28, 32, 40, 48, 64, 80, 96]
rounded:
  control: 6px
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

# DESIGN.md — Herramienta tecnica

> Procedencia: tamaños, radios y alturas de control tomados de Primer (MIT), https://primer.style/foundations/primitives/size ;
> estructura y desplazamientos de las sombras tomados de Fluent UI (MIT), https://github.com/microsoft/fluentui/blob/master/packages/tokens/src/utils/shadows.ts . Leídos el 2026-12-08. Opacidades, colores, nombres y texto son propios.

## Resumen (Overview)

Para herramientas de quien programa u opera: el contenido es texto, registros y órdenes; todo se puede hacer con teclado.

## Colores (Colors)

Fondo cálido casi blanco o casi negro verdoso. El acento marca el foco de trabajo; los estados llevan además una palabra o un signo.

## Tipografía (Typography)

Monoespaciada para datos y órdenes, pila del sistema para la prosa.

Escala fluida: título `clamp(1.5rem, 1.2rem + 1.2vw, 2.25rem)`; el cuerpo no baja de 16px.

## Composición (Layout)

Paneles que se reparten el ancho; en móvil, uno cada vez. Espacios: 2, 4, 6, 8, 12, 16, 20, 24, 28, 32, 40, 48, 64, 80 y 96 px.

## Elevación y profundidad (Elevation & Depth)

Dos capas de sombra (ambiente y principal): `0 0 2px` más `0 4px 8px` para menús, `0 0 8px` más `0 14px 28px` para diálogos, con las opacidades propias 0,10 y 0,16.

## Formas (Shapes)

Radios de 3, 6 y 12 px; alturas de control de 24, 28, 32, 40 y 48 px.

## Movimiento (Motion & Micro-interaction)

Solo el cursor y el indicador de actividad se mueven.

Con `prefers-reduced-motion: reduce` no hay desplazamientos: el cambio de estado es instantáneo o un fundido corto.

## Voz y contenido (Voice & Content Strategy)

Precisa y sin cortesías; cada error trae la orden o el paso para seguir.

## Componentes (Components)

Lista de registros, línea de órdenes, panel de detalle; estados reposo, foco visible (anillo de 2 px), activo, desactivado, error y cargando.

## Sí y no (Do's and Don'ts)

- Sí: mostrar el atajo junto a cada acción.
- Sí: conservar lo escrito cuando algo falla.
- No: ocultar la salida completa tras un resumen sin forma de verla.
