# Especificación: el informe de entrega no termina bien si no se puede entregar

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-06
> Origen: decisión D8 del plan de cierre; el dueño aceptó la recomendación en conversación el 2026-12-03.
> Enmienda: `2026-12-05-informe-de-entrega-llano` (apartado «Significado del código de salida» y CA-011 en lo que toca a ese informe)

## 1. Contexto y motivación

El informe de entrega terminaba con 0 aunque las pruebas hubieran fallado o nadie hubiera aprobado lo pedido: el 0 solo decía «se generó». Un automatismo que mira el código de salida daba por buena una entrega que no lo era.

## 2. Objetivo

El código de salida del informe de entrega solo es 0 cuando lo registrado permite entregar. El informe se sigue generando y guardando igual.

## 3. Códigos

Son los mismos de la orden de verificación.

| Código | Cuándo |
|---|---|
| 0 | informe generado, la verificación pasó y el registro trae una aprobación comprobable de la especificación |
| 1 | no permite entregar: la verificación falló, no ejecutó pruebas, el registro se contradice, falta la aprobación comprobable o se hizo con el proveedor de pruebas; también si el informe no se generó o no se pudo guardar |
| 4 | la verificación no se pudo completar porque falló el entorno donde se comprueba |

El código de «no verificable» de la orden de verificación no puede darse aquí: una verificación así no se registra.

## 4. Requisitos y criterios de aceptación

- **CA-001-01** Con la verificación pasada, aprobación comprobable y sin proveedor de pruebas, termina con 0.
- **CA-001-02** Sin aprobación comprobable (ninguna, o solo declarada) termina con 1 aunque las pruebas hayan pasado.
- **CA-001-03** Con una verificación fallida, sin pruebas o contradictoria termina con 1; con fallo del entorno, con 4; en los cuatro casos aunque haya aprobación.
- **CA-001-04** Lo hecho con el proveedor de pruebas no termina con 0: el propio informe dice que no sirve como evidencia de una entrega.
- **CA-001-05** Cuando no termina con 0, el informe sale y se guarda igual que antes, y la orden dice por qué en la salida de errores. La salida legible por máquina trae el código y la lista de impedimentos.
- **CA-001-06** El contenido del informe no cambia.
- **CA-001-07** La referencia, la página de la cadena de evidencia y el contrato público publican la tabla de códigos.

## 5. Fuera de alcance

Exigir que la cadena esté firmada o que se comprobara que las pruebas fallan sin el cambio: el informe ya lo dice y no es condición del código.

## 6. Compatibilidad

Cambio incompatible dentro de la versión mayor en preparación: quien tratara el 0 como «informe generado» debe mirar la salida.
