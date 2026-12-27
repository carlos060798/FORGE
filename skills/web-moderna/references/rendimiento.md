---
origen: propio
licencia: MIT
cambios: texto original escrito para Fragua
---

# Rendimiento percibido

- **Primera vista:** lo que se ve al abrir se pinta sin esperar a JavaScript. Scripts con `defer` o `type="module"`; CSS crítico pequeño.
- **Imágenes:** `width` y `height` siempre (evita saltos), `loading="lazy"` en las que quedan fuera de la primera vista, formatos modernos con `<picture>` y alternativa, `srcset` y `sizes` para no bajar más píxeles de los que se pintan. La imagen principal, sin carga diferida.
- **Fuentes:** la pila del sistema no cuesta nada. Si hay fuente propia: servida desde el proyecto, subconjunto de los caracteres usados (respetando su licencia), `font-display: swap` y como mucho dos familias.
- **Respuesta a la interacción:** la acción principal da una señal en menos de 100 ms (estado del botón); tareas largas troceadas para no bloquear; si tarda más de 1 s, estado de carga con texto.
- **Estabilidad:** reserva el sitio de lo que llega tarde (anuncios, avisos, imágenes, esqueletos del mismo tamaño).
- **Red lenta:** prueba la pantalla con la red limitada del navegador; lo esencial debe poder usarse.
- **Medir antes de optimizar:** las métricas de experiencia del navegador (pintado del elemento mayor, estabilidad del diseño, respuesta a la interacción) con las herramientas de desarrollo; anota la cifra antes y después.
- **Sin dependencias de más:** cada librería añadida se justifica por lo que ahorra frente a lo nativo.
