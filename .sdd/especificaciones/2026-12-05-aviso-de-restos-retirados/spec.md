# Especificación: actualizar y diagnosticar dicen qué restos retirados siguen instalados

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-05
> Origen: auditoría de entrega sobre `b043b23`, hallazgo E-02.

## 1. Contexto y motivación

La limpieza retiró una orden, una capacidad y tres plantillas. Quien las tenía instaladas las conserva, porque actualizar no borra. El historial y la guía de migración lo dicen, pero las órdenes de actualizar y diagnosticar callan: informan de que todo está al día con lo retirado todavía en el proyecto.

## 2. Objetivo

La persona sabe, por la propia salida, qué le quedó de lo retirado y que quitarlo es decisión suya.

## 3. Requisitos y criterios de aceptación

- **CA-001-01** Al actualizar un proyecto con restos retirados, la salida lista cada uno con su ruta, en todas las herramientas instaladas.
- **CA-001-02** El diagnóstico lista los mismos restos.
- **CA-001-03** Ninguna de las dos órdenes borra ni cambia esos archivos.
- **CA-001-04** El aviso solo informa: no cuenta como problema ni cambia el código de salida, tampoco en el diagnóstico estricto.
- **CA-001-05** Sin restos no se dice nada.
- **CA-001-06** La actualización de lo instalado en las carpetas personales avisa de los restos que haya en ellas.

## 4. Límites conocidos

Se reconocen por su ruta y su nombre: si la persona creó algo propio con el mismo nombre en el mismo sitio, también se lista; por eso nunca se borra.

## 5. Fuera de alcance

Borrar los restos, ni siquiera a petición; avisar de ellos al iniciar.
