---
name: marca-desde-cero
description: "Crea o adapta la marca de un proyecto: paleta con contraste calculado (nunca de memoria), letra libre con licencia comprobada o la del sistema, logotipo tipográfico en SVG y ficha de voz, y lo deja en DESIGN.md. Úsala cuando la persona no tenga marca o traiga colores o logo propios, tras la entrevista de diseño y antes de las direcciones."
compatibility: "Valida con la CLI fragua (orden diseno comprobar todo) si está; si no, calcula con la fórmula escrita en la skill. No incluye fuentes ni consulta registros de marcas."
allowed-tools: Read Write
metadata:
  fragua-nivel: "medio"
---

# Marca desde cero

Con P5, P6 y P7 de la entrevista (y las medidas de `referencias.md` si hay), crea una marca pequeña y comprobable. El resultado va a `DESIGN.md` del proyecto (skill `design-md`).

## Paleta
Algoritmo en [references/paleta.md](references/paleta.md):
1. Matiz del acento según P5 y P7 (cálido, frío o verde), sin colores vetados ni el degradado violeta-azul.
2. Neutros teñidos con el acento: fondo, superficie, borde, texto secundario, texto principal.
3. Estados (éxito, aviso, error) con matices distintos del acento, siempre acompañados de texto o icono.
4. **Contraste calculado, nunca de memoria.** Escribe los pares en `DESIGN.md` y ejecuta «diseno comprobar todo» de la CLI fragua; si la orden no existe en tu instalación, calcula con la fórmula de la referencia (puedes ejecutar el pequeño cálculo con node) y escribe la razón con dos decimales. Ajusta en pasos de 2 % de luminosidad hasta llegar al mínimo.
5. Anota la paleta en `.sdd/diseno/huellas.json` para no repetirla: `{"huellas": [{"paleta": [fondo, superficie, texto, texto-secundario, acento], "tipos": [principal, apoyo]}]}`. La comprobación avisa si otra dirección se le parece.

## Letra
Reglas en [references/tipografia.md](references/tipografia.md). Por defecto, la pila del sistema `system-ui, sans-serif`, que no necesita licencia. Una fuente libre solo entra si se abre su archivo de licencia en ese momento y se anota en los créditos del proyecto. Fragua no incluye fuentes en su paquete: se descargan al proyecto con su licencia al lado.

## Logotipo
Tipográfico y en SVG, en tres versiones: [references/logotipo.md](references/logotipo.md). Aviso obligatorio a la persona: no se comprueba en registros de marcas.

## Voz
Ficha de 6 líneas: [references/tono.md](references/tono.md).

## Si la persona ya tiene marca
- Respeta sus colores; si un par no llega al mínimo, propone el ajuste más pequeño y enseña antes y después con su razón.
- Si trae un logo en imagen, no se redibuja ni se vectoriza sin su permiso: se usa como lo entregue.

## Prohibido
- Copiar colores, logotipos o letras de una marca ajena reconocible.
- Fuentes propietarias o sin licencia comprobada; cargar fuentes desde un servicio de internet sin avisar de que es un destino de red nuevo.
- Afirmar que un par cumple sin haberlo calculado.

## Salida
Bloque de tokens con `contrast-pairs` y `fonts` en `DESIGN.md`, logotipo en `.sdd/diseno/marca/` (3 SVG) y la ficha de voz.
