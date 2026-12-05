---
id: 2026-12-04-marca-sin-modelo-real
titulo: "Lo producido con el proveedor de pruebas dice «sin modelo real» en la primera línea de lo que lee una persona"
tamano: pequeño
estado: borrador
creada: 2026-12-02
autor: humano  # redactada por Claude (equipo de verificación); la aprobación es del dueño
etiquetas: [stub, evidencia, honestidad, brecha-C-03]
---

# Especificación: marca legible «sin modelo real»

## Contexto
Brecha C-03 del plan maestro; completa CA-003-01 y CA-003-04 de `2026-11-27-stub-explicito`, que quedaron parciales: la evidencia lleva `sin_modelo_real: true` dentro del sello, pero la salida legible no lo muestra y las respuestas de relleno del proveedor de pruebas no llevan marca.

## Criterios de aceptación
- **CA-001**: Cuando una evidencia registrada se hizo con el proveedor de pruebas, el resultado lo dice en un campo legible por máquina y el texto para la persona tiene en su **primera línea** «SIN MODELO REAL / NO REAL MODEL». Sin proveedor de pruebas, esa marca no aparece. (P1)
- **CA-002**: Las respuestas por defecto del proveedor de pruebas (las que no vienen de un guion de prueba) llevan la marca en su primera línea si son texto, o un campo `sin_modelo_real: true` si son datos estructurados, de modo que no puedan llegar a un artefacto como si fuesen contenido generado. (P1)
- **CA-003**: La marca es una sola constante compartida por la consola, la evidencia y el proveedor. (P2)

## Fuera de alcance
- Las respuestas de los guiones de prueba (las escribe la propia prueba).
