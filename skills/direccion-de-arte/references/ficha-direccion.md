# Ficha de dirección (13 campos)

Copia este bloque en `.sdd/diseno/direcciones/<letra>.md`. Cada campo decide algo; si un campo lo firmaría cualquier producto, rehazlo.

```
# Dirección X · <nombre de 1-2 palabras, no un adjetivo>
```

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

## Notas
- `tipografia`: nunca una fuente propietaria; la pila por defecto es `system-ui, sans-serif`.
- `color`: nombres propios («minio», «cartón»), no «primario». Los ratios se calculan (skill `marca-desde-cero`).
- `movimiento`: con `prefers-reduced-motion: reduce` el movimiento se detiene o se cambia por un cambio de opacidad corto.
