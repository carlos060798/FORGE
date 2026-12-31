# Dirección A · Taller
concepto: el resguardo de cartón que te dan al dejar algo a arreglar. El número manda; la línea troquelada separa qué es de cuándo; el estado es un sello.
eje-dominante: dato
jerarquia: 1 número de turno · 2 estado del arreglo · 3 objeto entregado · 4 acción principal: confirmar que vienes
composicion: densa, esquinas rectas; una columna con el resguardo a lo ancho / dos columnas, resguardo a la izquierda y cola a la derecha; firma: la línea troquelada que corta la tarjeta
regla-de-ruptura: el nombre del objeto va en segundo plano, porque en el taller se te conoce por el número
tipografia: principal ui-monospace 800; apoyo system-ui; escala ratio 1.333; cifras tabulares
color: cartón #F3E9D8 fondo; tinta #22211F texto; minio #B3360B sello; gris lápiz #5B5650 apoyo; pares #22211F/#F3E9D8 14.1, #5B5650/#F3E9D8 5.9
movimiento: el sello cae 180 ms al cambiar de estado; con movimiento reducido aparece sin caer
voz: etiqueta de mostrador · botón «Confirmo que voy» · error «No se guardó tu confirmación. Tu turno 047 sigue igual. Reintenta.»
estados: vacío «Aún no has dejado nada. Apunta tu objeto» · error «No llegó tu confirmación. El turno 047 no ha cambiado. Reintentar» · carga el número en gris lápiz
para-quien-encaja: vecinos que ya conocen el taller y quieren saber cuándo les toca   riesgo: pierde calidez para quien llega por primera vez
tokens:
```yaml
colors:
  carton: "#F3E9D8"
  tinta: "#22211F"
```
