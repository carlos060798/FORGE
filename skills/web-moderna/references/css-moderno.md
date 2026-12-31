---
origen: propio
licencia: MIT
cambios: texto original escrito para Fragua
---

# CSS moderno

- **Rejilla y flexbox:** `display: grid` para la composición de la página (con `grid-template-areas` cuando ayuda a leerla); flexbox para alinear dentro de una fila. `gap` en lugar de márgenes entre hijos.
- **Adaptarse al sitio, no solo a la pantalla:** las consultas de contenedor (`container-type: inline-size` y `@container`) hacen que un componente cambie según el ancho que le dan. Las consultas de pantalla (`@media`) quedan para la composición general. Empieza por el móvil y añade a partir de anchos mayores.
- **Escalas fluidas:** `clamp(mín, preferido, máx)` para tamaños de letra y espacios que crecen con el ancho sin saltos; el mínimo nunca baja del cuerpo legible (16 px).
- **Variables (custom properties):** los tokens de `DESIGN.md` se declaran una vez en `:root` y todo lo demás los usa. Nada de colores sueltos en los componentes.
- **Tema claro y oscuro:** `color-scheme: light dark` y la función `light-dark()` o `@media (prefers-color-scheme: dark)`; cada par de contraste se comprueba en los dos.
- **Colores relativos y mezcla:** `color-mix()` y la sintaxis de color relativo derivan estados (pasar el puntero, pulsado) de un token sin inventar colores nuevos. Comprueba el contraste del resultado.
- **Capas:** `@layer` ordena base, componentes y utilidades para que la especificidad no decida por ti.
- **Anidado nativo:** se puede anidar selectores sin preprocesador; no más de dos niveles.
- **Selector `:has()`:** estiliza el padre según su contenido (una tarjeta con error, un formulario con un campo inválido) sin JavaScript.
- **Propiedades lógicas:** `margin-inline`, `padding-block`, `inset-inline-start` funcionan igual en idiomas de derecha a izquierda.
- **Foco:** `:focus-visible` para el anillo de teclado; nunca `outline: none` sin sustituto.
- **Movimiento:** toda `transition` o `animation` dentro de `@media (prefers-reduced-motion: no-preference)` o con su anulación en `reduce`.
- Antes de usar algo reciente, comprueba el soporte en los navegadores que pide el proyecto.
