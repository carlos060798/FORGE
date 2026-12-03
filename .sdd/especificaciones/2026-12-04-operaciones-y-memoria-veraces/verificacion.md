# Verificación: órdenes de operación y memoria de agentes

> Estado: verificación sin aprobar. La spec sigue en borrador.
> Equipo: Windows 11, Node 24.20.0. Rama `trabajo/docs`.

| Criterio | Estado | Evidencia |
|---|---|---|
| CA-001-01 descripciones | **Tiene prueba** | `tests/operaciones-y-memoria-veraces.test.js`, sobre la fuente y la skill generada |
| CA-001-02 cuerpos | **Tiene prueba** | misma suite (lista cerrada de frases). Cómo se comporta un modelo con esos textos **no está probado** |
| CA-001-03 tabla de etapas y ayuda | **Tiene prueba** | misma suite |
| CA-001-04 variantes al día | **Tiene prueba** | misma suite y `tests/anfitriones-claude.test.js` |
| CA-002-01 tabla de memoria contra el código | **Tiene prueba** | misma suite |
| CA-002-02 el de solo lectura no escribe | **Tiene prueba** | misma suite, ejecutando el guardián con la identidad de Claude Code. No se observó dentro de una sesión real |
| CA-002-03 ninguna promesa de registro automático | **Tiene prueba** | misma suite |

## Pruebas existentes que se cambiaron, y por qué

- `tests/fixtures/anfitriones/claude/agents/` (cuatro agentes): son la copia de referencia de lo que recibe Claude Code; el texto de esos agentes cambió a propósito.
- `tests/baseline-construcciones-claude.json`: las cuatro menciones del hook de memoria desaparecieron; el trinquete solo avanza.
- `tests/skills-estandar.test.js`: `sdd-compliance` bajó de 500 líneas y sale de la lista de excepciones, como la propia prueba pide. `docs/limitations.md` actualizado.
