# Verificación: documentación preparada aparte, incorporada

> Estado: verificación sin aprobar. La spec sigue en borrador.
> Equipo: Windows 11, Node 24.20.0. Rama `trabajo/docs`.

| Criterio | Estado | Evidencia |
|---|---|---|
| CA-001-01 existen, con tipo y en el índice | **Tiene prueba** | `tests/documentacion-integrada.test.js` |
| CA-001-02 cifras y dependencias contra el disco | **Tiene prueba** | misma suite. Las líneas y archivos de motor, orden y guardián se contaron a mano y **no** las vigila ninguna prueba |
| CA-001-03 las rutas citadas existen | **Tiene prueba** | misma suite. Que el estado de cada fila sea el justo se revisó por muestreo contra el código, **no fila por fila** |
| CA-001-04 todos los motivos de pausa | **Tiene prueba** | misma suite; faltaban `perfil`, `puerta` y `regresion` |
| CA-001-05 sin afirmaciones superadas ni referencias copiadas | **Tiene prueba** | misma suite (lista cerrada de frases) |
| Datos de terceros de la comparación | **No verificado** | Se conservan como los recogió el insumo; no se volvió a abrir ninguna fuente |

## Dónde quedó cada insumo

| Insumo | Destino |
|---|---|
| 00-INDICE, 01-introduccion | `docs/0-INDICE.md` e `introduction.md` ya lo cubrían; cifras del paquete, recontadas, en `CATALOGO-DE-FUNCIONALIDADES.md` |
| 02-empezar | No se incorpora: `PRIMEROS-15-MINUTOS.md` y la portada técnica |
| 03-conceptos | Ya cubierto por `core-concepts.md` y `ciclo-verificado.md`; tres términos nuevos en `GLOSARIO.md` y corregida su definición de «Anfitrión» |
| 04-arquitectura | Tabla de defensas en `architecture.md`; los diagramas ya estaban cubiertos |
| 05-funcionalidades | `CATALOGO-DE-FUNCIONALIDADES.md` |
| 06-casos-de-uso | `CASOS-DE-USO.md`; los públicos ya están en `PUBLICO-OBJETIVO.md` |
| 07-guias | Motivos de pausa que faltaban, en `ciclo-verificado.md`; el resto ya tenía guía |
| 08-referencia | No se incorpora: `referencia-cli.md`, `configuration.md` y `contrato/` |
| 09-comparativa | `analisis/COMPARATIVA-2026-12-02.md`, sin el gráfico de posiciones (era una apreciación) |
| 10-glosario-faq | `PREGUNTAS-FRECUENTES.md` y `GLOSARIO.md` |
| para-no-tecnicos | `PARA-NO-TECNICOS.md` |

No se editaron ni borraron los insumos. `docs-site/` no se regeneró con las páginas nuevas.

Posterior: la spec `2026-12-04-limpieza-del-repositorio` (en borrador) retiró del árbol esos insumos; siguen en la historia, en `1d63417`.
