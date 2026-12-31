# Verificación: ejemplos que una persona acuerda antes del cambio

Autoevaluación del 2026-12-30 en Windows 11, Docker 29.7.2. Sin revisión independiente y sin modelo. La especificación está sin aprobar.

| Criterio | Con prueba | Notas |
|---|---|---|
| CA-001-01 | Sí, `tests/ejemplos-acordados.test.js` («el formato») y `tests/ejemplos-motor.test.js` | Clave de más, valor no admitido y dos que se contradicen se rechazan |
| CA-001-02 | Sí | Reproducido antes: el 1 % daba «demostrado» y 0. Ahora, `ejemplo_incumplido` y 1. También con Docker real |
| CA-001-03 | Sí | Pantalla, `--json`, registro, evento, informe de entrega y lista de lo pedido |
| CA-001-04 | Sí | Agente, integración continua, código mal tecleado, sin terminal y firma fabricada. El terminal y el código son simulados: nadie ha firmado tecleando en una ventana real |
| CA-001-05 | Sí | Firmado con el cambio empezado sale como posterior; firmado varios commits antes sigue valiendo |
| CA-001-06 | Sí | Editar, borrar y añadir otro al lado |
| CA-001-07 | Sí | Con las señales de integración continua simuladas; no se ha ejecutado en GitHub ni en GitLab |
| CA-001-08 | Sí | Se revisa lo que entra en el contenedor; el aislamiento, con Docker real en `tests/ejemplos-docker.test.js` |
| CA-001-09 | Sí | Los ataques, con el Docker falso y con el real |
| CA-001-10 | Sí, `tests/ejemplos-motor.test.js` | Con un proveedor de pruebas, sin un modelo real |
| CA-001-11 | Sí | JavaScript, TypeScript y Python con Docker real |
| CA-001-12 | Sí, `tests/contrato-publico.test.js` («1.11») | Copia congelada en `tests/fixtures/contrato/v1.11/` |

## Reglas antiguas que cambian a propósito

- `tests/comprobar-pantalla.test.js` exigía la frase «Acordar por escrito lo que pides: todavía no». Ya se puede: ahora exige que la pantalla nombre `fragua ejemplos`.
- `tests/verificar-garantias.test.js` enumera las garantías: la lista gana `ejemplo_previo`.

## Límites conocidos

- Un archivo ignorado por git no entra en la huella que se guarda al firmar.
- Las firmas dependen de la ruta del proyecto: una copia en otra carpeta no las ve.
- Si la descripción del ejemplo no dice la regla, el motor puede agotar los intentos sin acertar.

No se hizo: la suite completa, Linux ni macOS, un ciclo con un modelo real, ni probarlo con personas que no programan.
