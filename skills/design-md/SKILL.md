---
name: design-md
description: "Escribe y mantiene DESIGN.md, la fuente de verdad visual del proyecto: frontmatter con tokens (colores, letra, espacios, radios), pares de contraste obligatorios y licencias de fuentes, más diez secciones fijas de prosa. Úsala al cerrar la dirección elegida y la marca, antes de implementar pantallas, o cuando un token cambie."
compatibility: "La validación sin modelo usa la CLI fragua (orden diseno comprobar todo); sin ella, la skill da la revisión manual."
allowed-tools: Read Write
metadata:
  fragua-nivel: "medio"
---

# DESIGN.md

Un solo archivo en la raíz del proyecto que dice cómo se ve y cómo habla el producto. Lo leen quien implementa (`desarrollador-frontend`), las comprobaciones del sitio y cualquier anfitrión: es Markdown con un bloque YAML, sin herramientas propias. Plantilla: `plantillas/DESIGN.md`.

## Formato
1. **Frontmatter** entre `---` con `version: alpha` y `name`.
2. **Tokens** en el frontmatter: `colors`, `typography`, `spacing`, `rounded`. Valores simples (texto, número, `#hex`), mapas por sangría de 2 espacios, listas con guion y referencias `{colors.acento}`. Sin anclas, etiquetas, bloques `|` ni llaves de flujo: el lector de Fragua no las admite.
3. **`contrast-pairs`**: lista de `[primero, segundo, mínimo]` con nombres de token o hex.
4. **`fonts`**: cada familia con `licencia` y `url-licencia` (la pila del sistema lleva «del sistema»).
5. **Diez secciones de prosa, en este orden:** Resumen · Colores · Tipografía · Composición · Elevación y profundidad · Formas · Movimiento · Voz y contenido · Componentes · Sí y no. Se admite el título en inglés entre paréntesis, que es el del formato original.

## Pares obligatorios
- texto/fondo, texto/superficie, texto secundario/fondo → 4,5:1 (texto grande: 3:1)
- texto sobre acento/acento (botón principal) → 4,5:1
- enlace/fondo → 4,5:1; si el enlace solo se distingue por color dentro de un párrafo, enlace/texto 3:1 o subrayado
- borde de campo/fondo, foco/fondo, iconos que informan/fondo → 3:1
- los mismos en modo oscuro, si lo hay

## Validar
«diseno comprobar todo» de la CLI fragua lee el bloque de la raíz, resuelve referencias, calcula cada par (también los de `colors-dark`), vigila el orden de las secciones y que cada fuente declare su licencia. También informa de lo que falte en `.sdd/diseno/`: separa esos avisos de los de DESIGN.md. **Si la orden no existe** en tu instalación, revisa a mano:
1. Cada referencia `{…}` apunta a un token que existe y no hay ciclos.
2. Calcula cada par con la fórmula de la skill `marca-desde-cero` y anota la razón con dos decimales al lado.
3. Las diez secciones están y en orden.
4. Ninguna fuente sin licencia; ninguna fuente propietaria.
Escribe al final «validado a mano, sin la orden» con la fecha.

## Reglas
- Un token cambia aquí y en ningún otro sitio; el código lo toma de aquí (variables CSS en `:root`).
- Nada de marcas reales como «inspiración»: la inspiración es la metáfora de la dirección elegida.
- Si el proyecto ya trae su propio DESIGN.md válido, se respeta y la ruta técnica puede saltar a una sola dirección.

## Salida
`DESIGN.md` en la raíz del proyecto, con tokens, pares, fuentes y las diez secciones.
