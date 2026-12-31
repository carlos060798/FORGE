---
name: web-moderna
description: "Guía propia y breve de la plataforma web actual para construir pantallas sin dependencias de más: HTML nativo para diálogos, menús y formularios, CSS moderno (rejilla, contenedores, variables, capas, colores relativos), componentes con estado (pestañas, avisos, acordeones, esqueletos) y rendimiento percibido. Úsala al implementar o revisar una pantalla web, antes de añadir una librería de interfaz."
allowed-tools: Read
metadata:
  fragua-nivel: "medio"
---

# Web moderna

Antes de añadir una librería, mira si el navegador ya lo hace. Texto escrito para Fragua (licencia MIT del paquete), sin copiar guías ajenas: [references/atribucion.md](references/atribucion.md).

Funciona sin red: no ejecuta herramientas externas ni descarga nada. Lee solo la referencia del tema que necesites.

## Temas
| Tema | Cuándo leerlo | Archivo |
|---|---|---|
| Diálogos, menús y avisos emergentes | ventanas modales, menús desplegables, confirmaciones | [references/dialogos-y-menus.md](references/dialogos-y-menus.md) |
| Formularios | cualquier campo, validación o envío | [references/formularios.md](references/formularios.md) |
| CSS moderno | rejilla, adaptar a contenedor, temas claro y oscuro, escalas fluidas | [references/css-moderno.md](references/css-moderno.md) |
| Componentes con estado | pestañas, avisos breves, acordeones, esqueletos de carga | [references/componentes-con-estado.md](references/componentes-con-estado.md) |
| Rendimiento percibido | imágenes, fuentes, carga y respuesta a la interacción | [references/rendimiento.md](references/rendimiento.md) |

## Reglas que valen siempre
1. **Elemento nativo antes que imitación:** `<button>`, `<a>`, `<dialog>`, `<details>`, `<input type=…>`, `<select>`. Un `div` con clic no es un botón.
2. **Mejora progresiva:** el contenido y la acción principal funcionan con HTML y CSS; el JavaScript añade, no sostiene.
3. **Comprueba el soporte** en las versiones de navegador que pide el proyecto antes de usar algo reciente; si falta, ofrece una alternativa simple, no un polyfill pesado.
4. **Sin dependencias nuevas** si la spec no las pide (regla de la constitución del proyecto).
5. **La mecánica mínima** (contraste, teclado, estados, movimiento reducido) está en la skill `interfaz-base`; esta skill dice cómo lograrla con la plataforma.
