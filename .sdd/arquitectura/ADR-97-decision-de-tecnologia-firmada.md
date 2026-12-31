# ADR-97: La tecnología decidida vive en un archivo firmado y el motor la lee antes de adivinar

> Estado: propuesta (falta la aceptación humana)
> Fecha: 2026-12-14
> Relacionada con: ADR-93; ficha E4-03 del plan Fragua 2.0 (D-14)
> Autor: Claude (falta la aceptación del dueño)

## Contexto

El motor deducía el lenguaje de los manifiestos: `package.json` ganaba siempre, aunque la persona hubiera elegido otra cosa.

## Decisión

`.sdd/especificaciones/<id>/decision-tecnica.yaml` (junto al plan; la especificación no nombra tecnología). La detección la
lee primero. Su huella es un campo más de la firma única, presente solo si el archivo existe. `fragua run` y `resume` se
detienen sin llamar a ningún modelo si no se entiende (`TEC-DECISION-ILEGIBLE`) o si la carpeta tiene un manifiesto de otro
lenguaje y ninguno del decidido (`TEC-DECISION-CHOCA`). Un proyecto vacío no choca.

El plan pide a la vez «se trata como Python» y «si choca, parada»: la detección trata el proyecto como Python y la
construcción se detiene hasta que exista su manifiesto (lo creará E4-04) o se corrija la decisión.

`orden_de_pruebas` solo se ejecuta si está en la lista de órdenes conocidas del lenguaje: el archivo lo puede escribir un
modelo y `fragua verificar` no exige firma.

## Alternativas consideradas

- Cabecera en la especificación o sección del plan: descartadas en D-14.
- Ejecutar cualquier `orden_de_pruebas` del archivo: abre una vía para ejecutar texto escrito por un modelo.

## Consecuencias

- Añadir, cambiar o quitar el archivo obliga a firmar otra vez.
- Sin archivo, detección y huellas son las de antes.
