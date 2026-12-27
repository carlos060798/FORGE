# Formulario técnico del brief (ruta técnica)

Un solo bloque en `.sdd/diseno/brief.md`. Cada campo admite `auto` (Fragua decide y lo anota con `decidido-por`).

```yaml
producto: "<una frase>"
usuarios: "<quién>"
dispositivos: movil | escritorio | ambos
primer-ancho: 360 | 1280
marca: nueva | "<ruta a un DESIGN.md propio>" | ["#hex", "#hex"]
tipografia: auto | [{familia: "<nombre>", licencia: "OFL-1.1", url-licencia: "<url>"}]
nivel: AA | AA+7:1-texto
modo-oscuro: si | no
densidad: compacta | normal | amplia
radio: 0 | 4 | 8 | 16
referencias: ["<url pública>"]
evitar: ["<lo que no se quiere>"]
tono: {trato: tu | usted, registro: formal | cercano}
idiomas: [es]
restricciones: ["<framework de CSS, sistema de diseño existente, marca obligatoria>"]
```

## Validación sin modelo
«diseno comprobar todo» de la CLI fragua comprueba el bloque ```yaml del brief: campos conocidos, hex bien formados, valores admitidos y que cada fuente declare su licencia (los pares de contraste se comprueban después, en DESIGN.md). Un error impide pasar a las direcciones.

**Si la orden no existe** en tu instalación, revisa a mano:
1. Cada hex tiene `#` y 3 o 6 cifras hexadecimales.
2. Los pares obligatorios de la skill `design-md` llegan a su mínimo (calcula la razón con la fórmula de la skill `marca-desde-cero`).
3. Cada fuente que no sea la pila del sistema trae `licencia` y `url-licencia`, y la licencia es OFL 1.1, Apache-2.0 o dominio público.

Escribe en el brief «validado a mano, sin la orden».
