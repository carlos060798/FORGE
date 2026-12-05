# Especificación: al proveedor sin su paquete opcional se le da un código de salida propio

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-06
> Origen: decisión D7 del plan de cierre; el dueño aceptó la recomendación en conversación el 2026-12-03: «usar un código nuevo».
> Enmienda: `2026-12-05-codigo-de-salida-sin-el-paquete-del-proveedor` (apartado 3 y CA-001-01, CA-001-06)

## 1. Contexto y motivación

El código 12 significaba «no hay proveedor configurado» y se reutilizó para «el proveedor elegido necesita una pieza opcional que no está instalada». Quien automatiza no puede distinguir dos causas con remedios distintos: elegir un proveedor, o instalar la pieza.

## 2. Objetivo

Cada causa tiene su código; el 12 vuelve a significar una sola cosa.

## 3. Requisitos y criterios de aceptación

- **CA-001-01** Con el proveedor elegido y su clave, pero sin la pieza opcional, la comprobación previa responde con el código 15 y un mensaje que dice cómo instalarla.
- **CA-001-02** El 15 no lo usa ninguna otra causa, ni coincide con un número que el entorno de ejecución reserve para sus propios fallos.
- **CA-001-03** Las órdenes que ejecutan y reanudan el trabajo salen con 15 antes de empezar: no crean estado.
- **CA-001-04** Sin ningún proveedor configurado se sigue saliendo con 12.
- **CA-001-05** El contrato público, la referencia, la lista de garantías y la guía que sigue quien lanza el motor desde una herramienta dicen los dos códigos por separado.

## 4. Fuera de alcance

El resto de códigos. Instalar la pieza por la persona.

## 5. Compatibilidad

Cambio incompatible respecto a la rama anterior, dentro de la versión mayor en preparación (no hay versión publicada en el registro de paquetes): quien trate el 12 como «falta la pieza» debe mirar el 15.
