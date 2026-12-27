---
version: alpha
name: Producto denso
colors:
  fondo: "#F4F5F7"
  superficie: "#FFFFFF"
  texto: "#1B1D24"
  texto-secundario: "#4E5563"
  acento: "#5B2E8C"
  texto-sobre-acento: "#FFFFFF"
  borde-campo: "#6B7280"
  foco: "#7A3E00"
  error: "#B3261E"
  exito: "#1D6F42"
colors-dark:
  fondo: "#15161B"
  superficie: "#202229"
  texto: "#ECEEF2"
  texto-secundario: "#AEB4C0"
  acento: "#C9A6F5"
  texto-sobre-acento: "#15161B"
  borde-campo: "#7F8796"
  foco: "#FFC46B"
  error: "#FF9A92"
  exito: "#79D3A1"
typography:
  principal: "system-ui, sans-serif"
  apoyo: "ui-monospace, monospace"
  cuerpo: 16px
  ratio: 1.2
  interlineado: 1.5
spacing:
  base: 4px
  escala: [2, 4, 8, 12, 16, 24, 32, 40, 48, 64, 80, 96, 160]
rounded:
  control: 4px
  contenedor: 8px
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

# DESIGN.md — Producto denso

> Procedencia: espaciado y movimiento tomados de Carbon Design System (Apache-2.0), https://carbondesignsystem.com/elements/spacing/overview/ y https://carbondesignsystem.com/elements/motion/overview/ ;
> radios tomados de Fluent UI (MIT), https://github.com/microsoft/fluentui/blob/master/packages/tokens/src/global/borderRadius.ts . Leídos el 2026-12-08. Colores, nombres y texto son propios.

## Resumen (Overview)

Para paneles y herramientas de trabajo diario: mucha información a la vista, ordenada en tablas y listas, con una acción principal por zona.

## Colores (Colors)

Fondo gris muy claro y superficies blancas. El acento marca selección y acción, nunca decora.

## Tipografía (Typography)

Pila del sistema; cifras tabulares en tablas. Etiquetas de 13 px solo para metadatos, cuerpo de 16 px.

Escala fluida: título `clamp(1.25rem, 1.1rem + 0.6vw, 1.75rem)`; el cuerpo no baja de 16px.

## Composición (Layout)

Rejilla densa. Espacios: 2, 4, 8, 12, 16, 24, 32, 40, 48, 64, 80, 96 y 160 px. En móvil las tablas pasan a lista.

## Elevación y profundidad (Elevation & Depth)

Dos niveles: superficie plana con borde y una capa elevada para menús y diálogos.

## Formas (Shapes)

Radios de 2 o 4 px en controles y 8 px en contenedores.

## Movimiento (Motion & Micro-interaction)

Duraciones de 70, 110, 150, 240, 400 y 700 ms. Curva estándar `cubic-bezier(0.2,0,0.38,0.9)`, entrada `(0,0,0.38,0.9)`, salida `(0.2,0,1,0.9)`.

Con `prefers-reduced-motion: reduce` no hay desplazamientos: el cambio de estado es instantáneo o un fundido corto.

## Voz y contenido (Voice & Content Strategy)

Impersonal y concreta; los botones llevan verbo y objeto («Exportar filas»).

## Componentes (Components)

Tabla con cabecera fija, filtros visibles, estado vacío con su acción, carga con esqueleto de filas y error que conserva los filtros.

## Sí y no (Do's and Don'ts)

- Sí: alinear cifras a la derecha.
- Sí: objetivo táctil de 24 px como mínimo, también en filas densas.
- No: tarjetas dentro de tarjetas.
