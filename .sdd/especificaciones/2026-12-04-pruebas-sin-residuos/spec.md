# Especificación: ejecutar las pruebas no deja residuos

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-04

## 1. Contexto y motivación

Las pruebas del repositorio crean carpetas temporales y muchas no las borran. En el equipo de desarrollo se acumularon unas cien mil entradas y del orden de 41 GB (estimación hecha al limpiarlas), hasta dejar el disco sin espacio y detener el trabajo.

## 2. Requisitos y criterios de aceptación

- **CA-001-01** Cada ejecución de la suite tiene su propia carpeta temporal, y todo lo que las pruebas crean como temporal queda dentro de ella.
- **CA-001-02** Al terminar la ejecución, la carpeta desaparece: tanto si las pruebas pasan como si fallan.
- **CA-001-03** Si la ejecución se interrumpe con una señal que se pueda atender, se detienen las pruebas en curso y la carpeta desaparece.
- **CA-002-01** El borrado actúa solo sobre la carpeta creada por esa ejecución. Un enlace que apunte fuera se quita sin tocar su destino, incluso si el enlace sustituyó a la propia carpeta.
- **CA-002-02** Los archivos que una prueba dejó protegidos contra escritura no impiden el borrado.
- **CA-002-03** Si algo no se puede borrar, se dice qué carpeta quedó; el resultado de las pruebas no cambia.
- **CA-003-01** Las pruebas que más carpetas dejan limpian lo suyo también cuando se ejecutan sueltas.

## 3. Fuera de alcance

Una terminación forzosa que no se puede atender (la carpeta queda); lo que una prueba escriba fuera de la zona temporal; los contenedores e imágenes de las pruebas con aislamiento real.
