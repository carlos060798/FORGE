---
origen: propio
licencia: MIT
cambios: texto original escrito para Fragua
---

# Formularios

- **Etiqueta visible** en cada campo con `<label for>`. El texto de ejemplo dentro del campo no sustituye a la etiqueta: desaparece al escribir.
- **Tipo correcto:** `type="email"`, `tel`, `number`, `date`, `url` y `inputmode` abren el teclado adecuado en el móvil. `autocomplete` con su valor estándar (`name`, `email`, `street-address`, `one-time-code`…) ahorra escritura.
- **Agrupar:** `<fieldset>` y `<legend>` para opciones relacionadas (radios, casillas).
- **Validación:** primero la del navegador (`required`, `min`, `maxlength`, `pattern`); el mensaje propio, con palabras de la persona, junto al campo y enlazado con `aria-describedby`. Valida al salir del campo o al enviar, no a cada tecla.
- **Error en tres partes:** qué pasó en ese campo, qué se conserva (lo escrito no se borra) y qué hacer. Al enviar con errores, el foco va al primero o a un resumen con enlaces a cada campo.
- **Estado del envío:** el botón muestra que está enviando y no admite un segundo envío; al terminar, confirmación con texto.
- **Pseudoclases útiles:** `:user-invalid` marca el error solo después de que la persona tocó el campo, no al cargar la página. Comprueba el soporte.
- **Objetivos:** campos y botones de 44 px de alto en móvil; separación suficiente para no tocar el de al lado.
- **Nunca** deshabilitar el pegado en contraseñas ni en códigos, ni pedir datos que la tarea no necesita.
