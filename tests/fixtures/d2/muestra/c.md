# Dirección C · Señal
concepto: el panel de andén que dice si tu tren llega, con un anillo que se va cerrando.
eje-dominante: progreso
jerarquia: 1 estado del arreglo · 2 cuánto falta · 3 número · 4 acción principal: avisarme
composicion: medio; tres columnas en escritorio y una en móvil, anillo circular arriba; firma: el anillo de progreso circular
regla-de-ruptura: fondo oscuro de día, porque se mira de lejos como un panel
tipografia: principal system-ui 800 mayúsculas; apoyo ui-sans-serif; escala ratio 1.5; cifras tabulares
color: noche #111418 fondo; tiza #F2F2EE texto; ámbar #F5C518 solo lo tocable; pares #F2F2EE/#111418 17.1, #F5C518/#111418 11.6
movimiento: el anillo avanza 400 ms al cambiar; con movimiento reducido salta sin animar
voz: telegrama · botón «Avísame» · error «Sin conexión. Tu sitio sigue guardado. Reintenta.»
estados: vacío «Nada en reparación. Deja un objeto» · error «Sin conexión. Tu sitio sigue guardado. Reintentar» · carga el anillo vacío
para-quien-encaja: quien espera fuera y mira el móvil de reojo   riesgo: frío para quien busca trato cercano
tokens:
```yaml
colors:
  noche: "#111418"
  tiza: "#F2F2EE"
```
