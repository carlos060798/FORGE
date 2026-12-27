---
version: alpha
name: Institucional clara
colors:
  fondo: "#FFFFFF"
  superficie: "#F2F4F5"
  texto: "#14161A"
  texto-secundario: "#4A5058"
  acento: "#8A1C5A"
  texto-sobre-acento: "#FFFFFF"
  borde-campo: "#5C636B"
  foco: "#14161A"
  error: "#A81C0F"
  exito: "#0F6B3A"
colors-dark:
  fondo: "#101214"
  superficie: "#1B1E22"
  texto: "#F2F4F5"
  texto-secundario: "#B9C0C7"
  acento: "#F5A3CE"
  texto-sobre-acento: "#101214"
  borde-campo: "#8C949C"
  foco: "#FFD54A"
  error: "#FF9C91"
  exito: "#7ED3A0"
typography:
  principal: "system-ui, sans-serif"
  apoyo: "ui-serif, Georgia, serif"
  cuerpo: 17px
  ratio: 1.25
  interlineado: 1.5
spacing:
  base: 5px
  escala: [5, 10, 15, 20, 25, 30, 40, 50, 60]
rounded:
  control: 0px
  contenedor: 0px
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

# DESIGN.md — Institucional clara

> Procedencia: espaciado y reglas de error tomados de GOV.UK Design System (MIT y Open Government Licence v3.0), https://design-system.service.gov.uk/styles/spacing/ y https://design-system.service.gov.uk/components/error-message/ ;
> escala de tamaños tomada de USWDS (CC0), https://designsystem.digital.gov/design-tokens/typesetting/font-size/ . Leídos el 2026-12-08. Colores, nombres y texto son propios.

## Resumen (Overview)

Para trámites, servicios y formularios que mucha gente debe terminar a la primera. Una tarea por pantalla, contraste alto y nada decorativo.

## Colores (Colors)

Un solo acento, para enlaces y la acción principal. El rojo queda para errores y siempre va con texto.

## Tipografía (Typography)

Pila del sistema. Tamaños de trabajo: 15, 17, 22, 32, 40 y 48 px, escritos en rem. Líneas de 45 a 75 caracteres.

Escala fluida: título `clamp(2rem, 1.5rem + 2vw, 3rem)`; el cuerpo no baja de 17px.

## Composición (Layout)

Una columna. Espacios en pantalla ancha: 0, 5, 10, 15, 20, 25, 30, 40, 50 y 60 px. Por debajo de 640 px: 0, 5, 10, 15, 15, 15, 20, 25, 30 y 40 px.

## Elevación y profundidad (Elevation & Depth)

Sin sombras: la jerarquía es tamaño, peso y espacio.

## Formas (Shapes)

Esquinas rectas y bordes de 2 px en los campos.

## Movimiento (Motion & Micro-interaction)

Ninguno por defecto.

Con `prefers-reduced-motion: reduce` no hay desplazamientos: el cambio de estado es instantáneo o un fundido corto.

## Voz y contenido (Voice & Content Strategy)

De usted, frases cortas. El error dice qué pasó y cómo arreglarlo («Escriba su nombre»), sin «inválido», «por favor» ni «ha ocurrido un error».

## Componentes (Components)

Formulario: etiqueta, pista, mensaje de error junto al campo, borde de error y un resumen arriba con la misma redacción. No se borra lo que la persona escribió.

## Sí y no (Do's and Don'ts)

- Sí: una pregunta o tarea por pantalla.
- Sí: prefijo «Error:» para lectores de pantalla.
- No: usar el mensaje de un campo para una caída del servicio; va en pantalla aparte.
