# Dirección X · <nombre de 1-2 palabras, no un adjetivo>

<!-- Plantilla de la skill direccion-de-arte. Rellena los 13 campos; ninguno puede quedar vacío ni con «moderno, limpio, intuitivo» solos. -->

concepto: <objeto o escena del mundo real que la pantalla imita, 1-2 frases>
eje-dominante: <dato | tiempo | objeto | persona | progreso | lugar | palabra> (lo más grande de la pantalla)
jerarquia: 1 <…> · 2 <…> · 3 <…> · 4 acción principal
composicion: <rejilla en móvil> / <rejilla en escritorio>; firma: <el único rasgo visual que se recuerda>
regla-de-ruptura: <una regla convencional que esta dirección rompe a propósito, y por qué>
tipografia: principal <pila del sistema o fuente libre> <peso>; apoyo <pila>; escala ratio <1.2-1.618>; cifras <tabulares | proporcionales>
color: <4-6 colores con nombre propio y papel>; pares de texto con su ratio calculado
movimiento: <qué se mueve, cuánto dura, qué pasa con movimiento reducido> (o «ninguno, porque…»)
voz: <registro> · ejemplo de botón · ejemplo de error
estados: vacío <texto + acción> · error <qué pasó / qué sigue igual / qué hacer> · carga <qué se ve>
para-quien-encaja: <1 frase>
riesgo: <1 frase: qué pierde esta dirección>
tokens: <bloque yaml con el formato de DESIGN.md (skill design-md)>

```yaml
colors:
  fondo: "#FAF7F2"
  superficie: "#FFFFFF"
  texto: "#1F2A37"
  texto-secundario: "#5B6472"
  acento: "#B4471F"
contrast-pairs:
  - [texto, fondo, 4.5]
  - ["#FFFFFF", acento, 4.5]
```

comprobacion: <«pasa N de M con diseno comprobar direcciones» | «comprobación manual, sin la orden» | «no supera: motivo»>
