---
origen: propio
licencia: MIT
cambios: texto original escrito para Fragua
---

# Diálogos, menús y avisos emergentes

- **Ventana modal:** el elemento `<dialog>` abierto con `showModal()` ya bloquea el resto de la página, atrapa el foco dentro y se cierra con Escape. No construyas una capa propia con `div` si no hace falta.
- **Al abrir:** el foco va al primer control útil (o al título si el contenido es largo). **Al cerrar:** vuelve al botón que lo abrió.
- **Título:** el diálogo tiene un encabezado y se asocia con `aria-labelledby`.
- **Confirmar algo que no se deshace:** el botón dice el verbo («Borrar 3 notas»), no «Aceptar»; el botón por defecto es el que no destruye.
- **Fondo:** el pseudoelemento `::backdrop` da estilo a lo que queda detrás; mantenlo con contraste suficiente para que se entienda que la página está en pausa.
- **Menús y paneles ligeros:** el atributo `popover` con un botón que lo controla (`popovertarget`) da apertura, cierre con Escape y cierre al tocar fuera sin JavaScript. Comprueba el soporte en los navegadores del proyecto; si falta, un `<details>` sirve para menús simples.
- **Posición:** el panel no tapa el control que lo abrió ni el foco; en móvil, mejor a lo ancho de la pantalla que flotante.
- **Movimiento:** la animación de entrada es corta (150–250 ms) y desaparece con `prefers-reduced-motion: reduce`.
- **Nunca** abrir un diálogo sin que la persona lo pida (salvo un error que bloquea), ni encadenar dos.
