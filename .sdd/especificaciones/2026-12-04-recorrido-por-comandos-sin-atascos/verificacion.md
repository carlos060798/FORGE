# Verificación: quien sigue la metodología llega de la idea a las tareas sin editar el estado a mano

> Autoevaluación de Claude, 2026-12-05. Sin revisión independiente. La spec sigue en borrador.

## Fallos reproducidos antes de corregir (Windows 11, prueba en rojo, proyectos temporales)

- `fragua step tasks` rechazaba con «No hay plan activo registrado» aunque el plan estuviera escrito: ninguna orden ni la línea de órdenes anotaba `plan_activo`; solo la demostración.
- `sdd.tareas` mandaba escribir `pipeline_step` en el estado.
- `forge`, `sdd.especificar` y `sdd.planificar` no nombraban `fragua aprobar spec`.
- `sdd.diseñar` anotaba `product_design_aprobado: true` al generar el diseño.
- `sdd.interpretar confirmar` no anotaba nada en un proyecto sin `estado.json` y nunca anotaba `ir_path`, que pide la etapa `design`.

## Criterios

| Criterio | Estado | Prueba o nota |
|---|---|---|
| CA-001-01 | Con prueba | `tests/recorrido-por-comandos.test.js` |
| CA-001-02 | Con prueba | Sin archivo, vacío, solo títulos, huecos entre corchetes, estado que declara otro plan y especificación activa fuera de su carpeta. El enlace hacia fuera no tiene prueba |
| CA-001-03 | Con prueba | `fragua validate`. `fragua status` usa la misma comprobación; sin prueba propia |
| CA-001-04 | Con prueba | La prueba lee el guion de la demostración; el recorrido de la demostración lo cubre `tests/demostracion.test.js` |
| CA-002-01 | Con prueba | Lectura de los bloques de `commands/` y `skills/` que se presentan como escritura del estado, con las formas de escritura conocidas. Una instrucción escrita en prosa no se detecta |
| CA-002-02 | Con prueba | Texto de las tres órdenes |
| CA-002-03 | Con prueba | El recorrido anota campos con la etapa y la aprobación ya en el estado |
| CA-002-04 | Con prueba | Que el asistente espere a la persona no se puede probar: es una instrucción |
| CA-002-05 | Con prueba | Proyecto sin `estado.json` |
| CA-003-01 | Con prueba, en parte | Ver los límites |

## Límites de la prueba del recorrido

- Ejecuta con bash los bloques de los apartados que mueven el estado, no todos los de cada orden. El texto fuera de esos bloques no se ejecuta: un asistente real podría hacer otra cosa.
- La fase de descubrimiento y los archivos que redacta el asistente (especificación, plan, tareas, diseño, idea) se escriben con contenido fijo, juzgados por el guardián como escrituras.
- `fragua step discovery`, `ir` y `design` los escribe la prueba: ninguna orden de la metodología los manda.
- La aprobación de la persona se registra desde la prueba: la orden real exige un terminal.
- El guardián se llama como hook con eventos de `Bash` y `Write`; no se ha probado dentro de una sesión de una herramienta real.
- Sin un bash utilizable las dos pruebas del recorrido se omiten.

## Pruebas ejecutadas (Windows 11, concurrencia 1)

| Qué | Resultado |
|---|---|
| `tests/recorrido-por-comandos.test.js` | 16 pasan, 0 fallan |
| Aprobaciones, órdenes, skills y publicación (13 archivos) | 540 pasan, 0 fallan |
| Máquina de estados, demostración, verificar y guardián (15 archivos) | 233 pasan, 0 fallan |
| Instalación y primer uso (14 archivos) | 303: 300 pasan, 0 fallan, 3 omitidas |
| `npm run typecheck`, `npm run estilo`, generadores con `--verificar` | sin hallazgos |
| `npm run emular` | 26 instalaciones, 0 con fallo |

No se ejecutó la suite completa, ni nada en Linux o macOS, ni con Docker, ni con un modelo real.

## Lo que queda abierto

- **Segunda especificación en el mismo proyecto:** cerrado después, con la spec `2026-12-04-segunda-especificacion` (ver su `verificacion.md`). Aquí se comprobó a mano que con la etapa en `tasks` o posterior `fragua step plan` respondía «transición inválida» y que tras `fragua reset` solo se volvía por `discovery`, `ir`, `design` y `spec`.
- La aprobación del plan y la confirmación del diseño siguen sin firma, y el guardián no impide a un agente escribir `product_design_aprobado` o `plan_aprobado`.
