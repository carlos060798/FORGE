---
name: presentar-diseno
description: "Enseña el diseño a la persona antes de construir: monta .sdd/diseno/index.html con 6 secciones fijas sin red, da siempre un gemelo en texto, pide elegir por letra o cambiar por sección y número, y hace la prueba de los 5 segundos. Úsala cuando haya direcciones, bocetos o textos que enseñar, o cuando la persona diga «enséñamelo»."
allowed-tools: Read Write
metadata:
  fragua-nivel: "medio"
---

# Presentar el diseño

La persona decide con lo que ve. Esta skill pone delante lo que hay, en el orden en que conviene mirarlo, y registra lo que elige.

## Pasos
1. Copia `plantillas/diseno/index.html` a `.sdd/diseno/index.html` (o actualízalo) y rellena las 6 secciones, con estos `id` fijos:
   1. `producto`: para quién, qué hace en 5 segundos, cómo se debe sentir, qué no incluye.
   2. `flujo`: el bloque Mermaid de `flujos.md` como texto y su versión en texto, con los finales (skill `diagramas`). Si hay un generador de dibujo sin red, se puede añadir el dibujo; nunca una librería cargada de internet.
   3. `direcciones`: A, B y C con su eje, su concepto, enlace al HTML y una línea de la crítica externa.
   4. `pantallas`: enlaces a los bocetos de `pantallas/`.
   5. `microtexto`: los 8 textos más visibles.
   6. `revision-humana`: «pasa N de M comprobaciones automáticas; K quedan para revisión humana» y la lista de lo que la persona debe mirar a mano.
2. Da el mensaje de presentación con la plantilla de abajo.
3. **Gemelo en texto.** Si el anfitrión no muestra imágenes ni abre navegador, o la persona no puede abrir el archivo, escribe en el chat, por dirección, cinco líneas: qué manda, metáfora, fondo y letra, cómo se ve el error, riesgo. Y el flujo como lista de flechas. Nunca digas «verás» algo que no puedes mostrar.
4. **Elegir.** La persona escribe una letra o una mezcla («B con el botón de C»). Repite lo entendido antes de hacerlo.
5. **Prueba de los 5 segundos.** «Mira la que elegiste 5 segundos y ciérrala. ¿Qué recuerdas?». Anota la respuesta literal en `.sdd/diseno/decision.md` (plantilla `plantillas/diseno/decision.md`). Si no recuerda lo que la dirección pone en primer lugar, dilo y propone un ajuste.
6. **Cambios** siempre por sección + número + verbo («pantalla 2, elemento 4, más grande»). Repite el cambio entendido antes de hacerlo. Tras 3 rondas en un mismo paso, avisa del coste antes de seguir.

## Plantilla del mensaje
`Te enseño <qué>. Ábrelo: <ruta>. Mira primero <sección>. Para elegir escribe la letra; para cambiar, di qué parte y cómo («B pero con el fondo oscuro de C»).`

## Bueno y malo
- Bueno: «Abre .sdd/diseno/index.html. Hay tres maneras de enseñar tu turno: A hace protagonista el número, B el día, C el estado. ¿Cuál se parece más a cómo hablarías con tus vecinos?»
- Malo: «He creado un diseño moderno y responsive. ¿Te gusta?»

## Reglas
- La elección y la prueba de 5 segundos son de la persona: no las rellenes tú.
- No afirmes que el diseño cumple una norma ni que es «único» o «responsivo»: di qué se comprobó y qué no.
- La página no carga nada de internet: los bocetos van enlazados como archivos locales.
- Tras construir, enseña capturas a 390 y 1280 px junto al boceto si el anfitrión puede hacerlas; si no, dilo y pide a la persona que lo mire.

## Salida
`.sdd/diseno/index.html`, `.sdd/diseno/decision.md` y el mensaje de presentación (con su gemelo en texto cuando haga falta).
