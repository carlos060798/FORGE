# Especificación: las órdenes de operación y la memoria de los agentes dicen la verdad (C-12 y C-13)

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-04
> Relacionada con: plan maestro del 2026-12-02, brechas C-12 y C-13; `.sdd/memoria/constitucion.md` (ningún documento afirma una capacidad que el código no tiene)

## 1. Contexto y motivación

Las órdenes de publicar, vigilar, versionar y revisar cumplimiento son texto que el modelo lee: ningún código las impone. Sus descripciones prometían una puerta «dura» y un «cumplimiento regulatorio», y la de cumplimiento llegaba a proponer un resultado «certificado» y a ejecutarse como paso de un servidor de integración.

Cinco de los catorce agentes no dejan memoria automática y no consta por qué. Al comprobarlo aparece además una contradicción: cuatro agentes de solo lectura figuran entre los que sí la dejan y sus instrucciones prometen que sus cambios se registrarán, pero la misma red de seguridad les impide escribir, así que no hay nada que registrar.

## 2. Objetivo

Quien lee la descripción de esas órdenes sabe que son instrucciones, no garantías. Quien quiere saber qué agentes recuerdan algo tiene una tabla que coincide con el código, y ningún agente promete un registro que no ocurre.

## 3. Decisiones y límites

- **No se cambia qué agentes están en la lista de memoria.** No hay constancia de la razón de la exclusión (la lista es anterior a cualquier decisión escrita y los catorce agentes ya existían), así que no se puede llamar descuido sin que el dueño lo diga. Se documenta y se deja la decisión abierta.
- **No se debilita la protección de solo lectura** para que la memoria funcione.
- Las órdenes de operación conservan sus pasos; cambian las afirmaciones.

## 4. Requisitos y criterios de aceptación

### Requisito 001: órdenes de operación

- **CA-001-01** La descripción de cada una de las cuatro órdenes dice que son instrucciones al modelo y que no son una garantía; ninguna promete una puerta dura ni un cumplimiento certificado.
- **CA-001-02** El cuerpo de cada una repite el aviso, y el de cumplimiento no ofrece resultados certificados, agentes que no existen ni ejecutarse como paso de un servidor de integración.
- **CA-001-03** La tabla de etapas y la ayuda dicen lo mismo.
- **CA-001-04** Las variantes generadas están al día con la fuente.

### Requisito 002: memoria de los agentes

- **CA-002-01** La referencia de agentes tiene una tabla de memoria que coincide, agente a agente, con la lista del código y con la lista de solo lectura, y dice que la razón de la exclusión no consta.
- **CA-002-02** Un agente de solo lectura de la lista no puede escribir cuando se conoce su identidad, ni con la herramienta de escritura ni anexando por la terminal.
- **CA-002-03** Ninguna instrucción de un agente de solo lectura promete que sus cambios se registrarán solos.

## 5. Decisiones abiertas para el dueño

1. Sacar de la lista a los cuatro agentes de solo lectura, o darles un camino de escritura acotado a su memoria (cambia la protección).
2. Incluir a los dos agentes de diseño, que sí escriben.

## 6. Fuera de alcance

Que las órdenes de operación pasen a imponerse con código.
