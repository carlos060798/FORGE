# Verificación: Fuente neutral de comandos, alternativa (a) (fase 6)

> Estado: **parcial, sin aprobar.** Se implementó la alternativa (a) de la recomendación (§5) y, de (c), solo el catálogo de
> construcciones (T7) y una regla para el caso falso medido. La spec y ADR-40 siguen en borrador/propuesta: la decisión D1 a D5
> (§10) es del dueño. No se hizo (b) ni (d), ni el generador de fuentes.

## Criterios

| Criterio | Estado | Evidencia |
|---|---|---|
| CA-N01 garantía por herramienta (11 claves, 3 tipos) | Hecho | `tests/adaptacion-garantias.test.js`, bloque «garantía por herramienta»: una prueba por clave (generica, agents, codex, zed, goose, copilot, cursor, gemini, windsurf, opencode, kiro) sobre los 79 artefactos instalables (skills propias, comandos y roles) fuera de la nota. Más una prueba de que las once dejan los mismos residuos. |
| CA-N02 residuos con cifra y trinquete | Hecho | `RESIDUOS_CONOCIDOS` (12 entradas, 24 coincidencias de patrón en 10 artefactos). Falla si aparece uno nuevo, si una cifra sube y, al revés, si baja o desaparece (hay que actualizar la lista). |
| CA-N03 inventario del fuente | Hecho | `tests/baseline-construcciones-claude.json` (84 archivos con construcciones) y la prueba «inventario del fuente». Una construcción nueva, o una cuenta que sube, falla hasta clasificarla. |
| CA-N04 Claude Code no cambia | Hecho | La prueba ejecuta `init --perfil completo` real para Claude y compara por sha256 cada archivo de `.claude/commands`, `agents` y `skills` con el del paquete (más de 100 archivos), y comprueba que solo la integración `claude` es nativa y que el instalador solo adapta las no nativas. |
| CA-N05 sin afirmaciones falsas | Hecho, con límite | La prueba busca «tu herramienta de código» como sujeto de `expone`, `inyecta`, `define`, `carga` o `tiene`. Hoy daba 2 casos (`sdd.construir:66`, `sdd.configurar:228`); la regla `claude-code-sujeto` del catálogo los pasa a condicional («Si tu herramienta de código lo permite, …»). **Límite:** una lista de cinco verbos no detecta toda afirmación falsa. |
| CA-N06, CA-N07 (solo en (c)) | No se hizo | Catálogo por archivo y sección (T8 a T10): no se implementó. Ver «Decisiones». |
| CA-N08 honestidad documental | Hecho | `docs/ANFITRIONES.md`, viñeta «La adaptación es textual»: qué se garantiza, el residuo con cifra y que **ninguna herramienta está probada**. |

## Tareas

| Tarea | Estado |
|---|---|
| T2 contador reutilizable | Hecho: `tests/ayudas/medir-construcciones.js` (patrones del Anexo A) |
| T3 invarianza de Claude | Hecho |
| T4 garantía por herramienta y residuos | Hecho (CA-N05 estuvo en rojo en su propio commit) |
| T5 baseline y trinquete | Hecho |
| T6 línea veraz en `docs/ANFITRIONES.md` | Hecho |
| T7 reglas a datos sin cambiar la salida | Hecho: `core/instalacion/construcciones-claude.js`. Misma huella sha256 antes y después de la salida adaptada de las 11 herramientas, de los 94 archivos del fuente con los 4 prefijos (con y sin rutas) y del `AGENTS.md`. Esa comparación se hizo a mano; lo que queda fijo en el repositorio es la prueba de cada regla (`tests/construcciones-claude.test.js`) y las de garantía. |
| T8 a T10 catálogo por archivo | No se hizo (ver «Decisiones») |
| T11 a T17 | Fuera de la alternativa (a): no se hicieron; T16 y T17 son del dueño con herramienta real |

## Diferencias con la medición de la spec

La spec contaba 15 renglones en 7 artefactos. La medición de hoy con el contador del Anexo A da **24 coincidencias en 10 artefactos**
(79 instalables): suma `sdd.comprimir` (`CLAUDE.md`), `sdd.constitucion` y el rol `seguridad` (`$ARGUMENTS`), que la spec no
contó, y cuenta `CLAUDE_PLUGIN_ROOT` también dentro de `CLAUDE_*`. No es un empeoramiento del código: es otra forma de contar. La
cifra de referencia ahora es la de `RESIDUOS_CONOCIDOS`.

## Decisiones (no tomadas aquí)

- **T8 a T10 (catálogo por archivo y sección):** no se implementó. Los residuos restantes no son sustituciones de palabras sino
  secciones con sentido solo en Claude Code (`CLAUDE_PLUGIN_ROOT`, el hook `agent-memory.js`), y la spec dice que (c) compensa solo
  si el dueño va a probar una herramienta en real (D1, D4). Sin esa prueba no hay forma de medir si limpiarlos mejora algo.
- La regla `claude-code-sujeto` sí se añadió porque convertía una afirmación verdadera sobre Claude en una falsa sobre otra herramienta
  (Principio XI), y el cambio solo alcanza a dos frases y a las herramientas que no son Claude Code.

## No verificado

- Que lo adaptado funcione en alguna herramienta: ninguna está probada (`docs/ANFITRIONES.md`, T16).
- Que algún residuo dañe una sesión real (T17).
- La sustitución de argumentos (`$ARGUMENTS`, `$1`) en cada herramienta: solo está documentada en algunas.
- Que los archivos de referencias de las skills (distintos de `SKILL.md`), que el instalador copia sin adaptar, sigan sin
  construcciones de Claude: hoy no tienen ninguna (medido), pero ninguna prueba lo vigila fuera del baseline del fuente, que sí las cuenta.
