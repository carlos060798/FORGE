# Dirección B · Almanaque
concepto: la hoja de calendario de la cocina donde la familia apunta quién va a qué y cuándo.
eje-dominante: tiempo
jerarquia: 1 día del turno · 2 hora · 3 objeto entregado · 4 acción principal: apuntarme ese día
composicion: aireada, esquinas redondeadas; rejilla de siete columnas en móvil y escritorio, el día marcado en el centro; firma: el día rodeado a mano
regla-de-ruptura: el día va antes que el número, porque nadie recuerda un número pero sí un martes
tipografia: principal 'Iowan Old Style', Georgia, serif 400 cursiva; apoyo system-ui; escala ratio 1.25; cifras proporcionales
color: papel #FBF8F1 fondo; hiedra #1F3D2B texto; teja #9C3D1E marca; pares #1F3D2B/#FBF8F1 11.2, #9C3D1E/#FBF8F1 6.4
movimiento: ninguno, porque una hoja de calendario no se mueve
voz: conversación · botón «Me apunto el martes» · error «No se guardó tu día. El martes sigue libre para ti. Prueba otra vez.»
estados: vacío «Este mes aún no hay turnos. Apunta tu objeto» · error «No se guardó tu día. El martes sigue libre. Reintentar» · carga la hoja en blanco con los días
para-quien-encaja: quien organiza la semana en papel   riesgo: el estado del arreglo se ve menos
tokens:
```yaml
colors:
  papel: "#FBF8F1"
  hiedra: "#1F3D2B"
```
