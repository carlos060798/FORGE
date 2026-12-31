# ADR-95 — La ruta guiada se mide aparte, con topes propios

Estado: propuesta (decidida por delegación, informe 540, 2026-12-09; falta la aceptación humana, J-01)
Fecha: 2026-12-14

Enmienda ADR-55.

## Contexto

La instalación por defecto es el perfil esencial más las piezas de diseño de la ruta guiada, y supera los topes del esencial. Instalar el diseño «bajo demanda» obligaría a salir a la terminal a mitad de `/sdd.diseñar`.

## Decisión

- El tope del esencial no sube: baja de 9 a 7 instrucciones de apoyo (6 agentes, 180 líneas de configuración).
- La ruta guiada tiene topes propios: 11 agentes, 21 skills, 7 órdenes y 6,5 KB de descripciones de skills. El informe 540 fijó 20 skills, antes de sumarse `eleccion-tecnologia`; el código (`core/instalacion/perfiles.js`) y `tests/perfil-esencial-medido.test.js` usan 21. La persona no ha decidido esa diferencia.
- Los alias de diseño retirados no van en la ruta guiada.
- `update` añade el diseño a una instalación sin ruta anotada, lo dice y anota la ruta.
- La ruta técnica instala el perfil completo; `--ruta tecnico --perfil esencial` queda como suelo medido, sin diseño.

## Consecuencias

Añadir una pieza de diseño exige cambiar el tope y la prueba `tests/perfil-esencial-medido.test.js`.
