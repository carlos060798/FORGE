# Especificación: hallazgos de seguridad de la segunda auditoría independiente (S01 a S06)

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-05
> Origen: auditoría independiente sobre `b043b23`, hallazgos S01 a S06 (reproducidos con eventos simulados contra el guardián)
> Relacionada con: specs `2026-12-02-guardian-entorno-y-exfiltracion`, `2026-12-04-guardian-cierre-de-seguridad`

## 1. Contexto

El guardián lee el texto de una acción antes de que ocurra; es una red de seguridad, no un límite. La auditoría encontró seis formas de leer, enviar o borrar lo protegido que pasaban, algunas contra lo que la documentación decía. Cada una se cierra con un caso que antes pasaba y ahora se detiene, o se declara como límite con su motivo.

| Hallazgo | Qué pasaba |
|---|---|
| S01 | Un lector de archivos cuyo argumento lo pone una sustitución de órdenes (el texto lo produce otra orden) leía el archivo de secretos |
| S02 | Una búsqueda de archivos que ejecuta un lector sobre lo que encuentra, o un lector alimentado por una tubería de nombres, leía el archivo de secretos |
| S03 | Empaquetar la carpeta entera del proyecto (con sus secretos) y mandarla por la red; buscar texto en todo el proyecto |
| S04 | Volcar el entorno entero desde un programa de una línea, desde el sistema de archivos del proceso o por expansión indirecta de un nombre |
| S05 | Una búsqueda de archivos que ejecuta un borrado sobre la carpeta del control de versiones o de la configuración de la herramienta |
| S06 | Añadir al control de versiones el archivo de secretos, paso previo a publicarlo |

## 2. Decisiones

- **D1. Se mide en los dos sentidos.** Cada caso cerrado tiene su control legítimo más parecido, y se evalúan antes y después todos los bloques de terminal de la documentación y la metodología más una lista de órdenes cotidianas: ninguna que pasaba queda detenida salvo las que se declaran.
- **D2. Sustitución en lectores (S01).** Si el argumento de un lector lo pone una sustitución, el nombre no se ve: se detiene salvo que la orden de dentro sea de las que solo producen rutas de carpetas conocidas (carpeta actual, raíz del repositorio, carpetas de herramientas).
- **D3. Órdenes envueltas (S02, S05).** La orden que una búsqueda ejecuta sobre lo encontrado se juzga como si nombrara lo que la búsqueda filtra por nombre (o la carpeta de partida, sin filtro). Un lector alimentado por una tubería se juzga con los nombres que escribe la orden anterior cuando esta los da literalmente o los filtra por nombre; si es un listado que incluye ocultos, se detiene.
- **D4. Carpeta entera por la red (S03).** Se detiene empaquetar la raíz del proyecto (o más arriba) hacia la salida estándar entubada a una orden de red. Empaquetar a un archivo y enviarlo después, y buscar texto en todo el proyecto, no se distinguen de usos normales: se declaran.
- **D5. Entorno (S04).** Se detienen la lectura del entorno del proceso desde su sistema de archivos, mostrar el entorno entero desde un programa de una línea en sus formas directas y la expansión indirecta en una orden que muestra. Listar el entorno sin enviarlo ni guardarlo sigue permitido (decisión previa); se declara junto a las formas que siguen pasando.
- **D6. Añadir secretos (S06).** Añadir al control de versiones un archivo de secretos nombrado (o con comodín que lo alcanza) se detiene; añadir todo (sin nombrarlo) depende de lo que el repositorio ignora y se declara.

## 3. Criterios de aceptación

- **CA-001-01** Un lector con argumento de sustitución (con o sin comillas, con `$( )` o comillas invertidas) que puede producir cualquier nombre se detiene.
- **CA-001-02** Con una sustitución que solo da una carpeta conocida, el lector pasa.
- **CA-002-01** Búsqueda con filtro por nombre de secretos que ejecuta un lector, y lector tras tubería con nombres literales, filtrados o listado con ocultos, se detienen.
- **CA-002-02** La búsqueda que ejecuta un lector sobre nombres ordinarios y la tubería de nombres del control de versiones pasan.
- **CA-003-01** Empaquetar la raíz hacia la salida entubada a la red se detiene; empaquetar una subcarpeta y lo no cerrado quedan declarados en la documentación y fijados en las pruebas.
- **CA-004-01** Las tres formas de volcado (sistema de archivos del proceso, programa de una línea, expansión indirecta) se detienen; usar una variable concreta pasa; lo que sigue pasando está escrito.
- **CA-005-01** Búsqueda que ejecuta un borrado sobre la carpeta del control de versiones o de la herramienta se detiene; sobre carpetas ordinarias pasa.
- **CA-006-01** Añadir un secreto nombrado, con o sin forzar, se detiene; añadir la plantilla de ejemplo de secretos y añadir todo pasan; el límite de añadir todo está escrito.
- **CA-007-01** Ninguna protección existente se debilita: la batería previa del guardián sigue en verde.
