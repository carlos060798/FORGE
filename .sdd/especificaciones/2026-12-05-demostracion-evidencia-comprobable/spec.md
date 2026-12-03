# Especificación: la demostración dice cómo comprobar después lo que dejó

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-05
> Origen: auditoría de entrega sobre `b043b23`, hallazgo E-04.
> Relacionada con: spec `2026-12-04-demostracion-reproducible`

## 1. Contexto y motivación

La demostración usa un estado de usuario temporal, con su propia clave, para no tocar nada de la persona. Lo que firma allí no se puede comprobar desde la terminal normal: la comprobación posterior dice que las firmas no se pueden comprobar o que no valen. La salida de la demostración no lo advierte y parece que la evidencia está alterada.

## 2. Objetivo

Quien termina la demostración sabe cómo comprobar la evidencia del proyecto que quedó, o por qué sin eso no puede.

## 3. Requisitos y criterios de aceptación

- **CA-001-01** Al terminar con éxito y conservando la carpeta, la salida dice que lo firmado usa una clave temporal, dónde está el estado de usuario que la tiene y cómo indicarlo al comprobar.
- **CA-001-02** Siguiendo esa indicación, la comprobación de la cadena de evidencia del proyecto de la demostración la da por íntegra y firmada.
- **CA-001-03** Si se pidió borrar la carpeta, no se da una indicación que ya no sirve.

## 4. Fuera de alcance

Que la demostración use la clave de la persona.
