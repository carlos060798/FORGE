# Verificación: dos portadas

> Estado: verificación sin aprobar. La spec sigue en borrador: la aprobación es del dueño.
> Equipo: Windows 11, Node 24.20.0. Rama `trabajo/docs`.

| Criterio | Estado | Evidencia |
|---|---|---|
| CA-001-01 las dos puertas en el primer apartado | **Tiene prueba** | `tests/portadas.test.js` |
| CA-001-02 ruta de tres documentos como máximo | **Tiene prueba** | misma suite |
| CA-001-03 menos de 1500 palabras hasta el primer resultado | **Tiene prueba** | misma suite, que imprime la cuenta en cada pasada (unas 600 palabras la portada no técnica y unas 400 la técnica, contando la primera página hasta las puertas) |
| CA-002-01 sin jerga y con informe obtenible sin clave ni Docker | **Parcial** | La jerga se busca con una lista cerrada (se excluye el nombre propio «Gemini CLI»). Los pasos `init` y `comprobar-sitio` se ejecutan; **no** se ejecutan la clonación, la instalación global ni la conversación con un asistente |
| CA-002-02 declara lo no garantizado y lo no probado | **Tiene prueba** | misma suite |
| CA-002-03 límites de equipo declarados | **Tiene prueba** | misma suite |
| CA-002-04 la aprobación no vale con otra clave | **Tiene prueba** | misma suite: además, la otra persona no puede añadir la suya sobre el mismo registro |
| Que una persona no técnica llegue al resultado | **No verificado** | Brecha D-01: la prueba con personas es del dueño |
