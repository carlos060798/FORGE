# Verificación: salidas de la orden y textos instalados honestos

> Spec en **borrador**: nadie la ha aprobado. Equipo: Windows 11, Node 24, Git Bash. Sin claves, sin modelos y sin ejecutar ninguna
> herramienta de código: todo lo de aquí mide archivos escritos y texto impreso.

## Criterio a criterio

| Criterio | Estado | Prueba |
|---|---|---|
| CA-001-01 «Modo» con la carpeta del perfil | hecho | `tests/instalador-sin-claude.test.js`, `tests/salidas-honestas.test.js` |
| CA-001-02 modelos vigentes con referencias | hecho (cambia la prueba) | `tests/modelos-vigentes.test.js`: mira `SKILL.md` y los `references/*.md` que enlaza; los identificadores viejos no pueden estar en ninguno |
| CA-001-03 «la CLI fragua en…» no es una orden | hecho (cambia la prueba, no la skill) | `tests/ordenes-citadas.test.js`, con contraprueba de que `` `fragua inexistente` `` tras «CLI» sí se detecta |
| CA-001-04 referencia de la orden | hecho | `tests/referencia-cli.test.js`, `tests/salidas-honestas.test.js` |
| CA-002-01 «Siguiente paso» por herramienta | hecho | `salidas-honestas` (función pura con los 13 perfiles y `doctor` real en un proyecto de Codex) |
| CA-002-02 MCP opcional por herramienta | hecho (criterio corregido durante el trabajo: las órdenes que citaba `doctor`, `/forge.desplegar` (solo alias de skill), `/sdd.github.pr` y `/forge.diseño`, no son comandos) | `salidas-honestas` con Codex (lee `.codex/config.toml`), `tests/doctor-banner-mcp.test.js` con Claude Code |
| CA-002-03 el terminal del editor no es señal | hecho (cambia a propósito la CA-005-03 de `2026-11-30-camino-ligero-accesible`) | `tests/camino-ligero-accesible.test.js`, `salidas-honestas` |
| CA-002-04 ayuda de `probar-modelo` | hecho | `salidas-honestas` |
| CA-002-05 cierre de `init` y sección de instrucciones | hecho | `salidas-honestas` (sustitución de la sección antigua, conservación de lo escrito después, `## Fragua` de la persona intacto, repetición idéntica) |
| CA-002-06 `aprobar` | hecho en parte | `salidas-honestas` prueba «sin spec que aprobar»; el aviso posterior a una aprobación real exige un terminal interactivo y **no tiene prueba** |
| CA-003-01, 02 nota de anfitrión | hecho | `salidas-honestas` con Codex (con y sin `--con-hooks`) y Gemini; `generar-skills.mjs --verificar` valida las 1282 variantes |
| CA-003-03 agentes nativos | hecho | `salidas-honestas` (Codex y Zed) |
| CA-003-04 `AGENTS.md` de Gemini con `/sdd:<nombre>` | hecho | `tests/agents-md-anfitrion.test.js`, `salidas-honestas` |
| CA-003-05 hook de memoria | hecho | `salidas-honestas`; ejemplo del catálogo en `tests/construcciones-claude.test.js` |
| CA-004-01, 02 documentación copiada | hecho | `salidas-honestas`: 30 documentos declarados en `core/instalacion/documentos-usuario.js` y todos los enlaces relativos de una instalación real (fuera de bloques de código) apuntan a un archivo que existe. Las **anclas** (`#sección`) no se comprueban |
| CA-004-03 nota de hooks personalizados | hecho | `salidas-honestas` |
| CA-005-01 destino desconocido | hecho | `salidas-honestas`; el importe no cambia (ya se valoraba al precio más caro) |
| CA-005-02 `dispatch` para la herramienta instalada | hecho | `salidas-honestas`, `tests/skills-conformes.test.js` (adaptador de Claude Code sin cambios) |
| CA-006-01 generadores | hecho | `salidas-honestas`, sobre una copia temporal del repositorio |

## Cambios de comportamiento a propósito (y las pruebas que se movieron)

- Mensajes de cierre: «FORGE instalado/listo» pasa a «Fragua instalado/listo» y «no es de FORGE» a «no es de Fragua»
  (`instalacion-2a`, `escritura-global`, `puesta-al-dia-revision`, `agentes-nativos`, `instalador-invertido`).
- La sección de `CLAUDE.md` pasa de `## FORGE` a `## Fragua`. La antigua se sustituye. Antes, al actualizar se cortaba en el primer
  encabezado de segundo nivel que **no** empezara por «F», así que una sección de la persona como «## Funciones propias» que viniera
  detrás se perdía; ahora se corta en la marca de versión. Un `## Fragua` sin marca se considera de la persona y no se toca.
- `TERM_PROGRAM=vscode` deja de contar como Claude Code (`camino-ligero-accesible`).
- El guardián se registra **antes** de escribir los textos, para que nota y `AGENTS.md` digan lo que quedó registrado (si el archivo de
  hooks no se pudo fusionar, dicen que no está). Con `--sin-hooks` la nota lo deja condicionado, porque el archivo antiguo no se borra.
- En una instalación global la nota cita la carpeta personal de agentes (`~/.codex/agents/`) o ninguna donde no está confirmada.
- `forge dispatch` en un proyecto instalado para otra herramienta ya no cae en `speckit` (no escribe `speckit-handoff/`): gana el
  adaptador nuevo `anfitrion`. `--adapter=speckit` sigue disponible. `forge run` y `forge resume` no se tocan.
- `.sdd/docs/` pasa de todos los `.md` de `docs/` a 30. Un proyecto ya instalado conserva su copia antigua (`init` nunca la rehace).
- `AGENTS.md` de Gemini escribe `/forge` y `/sdd:<nombre>` (`agents-md-anfitrion`).

## Lo que NO se hizo o no se probó

- Nada se probó dentro de una herramienta ni con un modelo. Que Codex, Gemini u otra deleguen en los agentes nativos o ejecuten los
  hooks posteriores **no está comprobado**; los textos lo dicen.
- Las **skills** instaladas en Gemini siguen nombrando los comandos como skills («la skill `sdd-planificar`»); la nota explica que
  además existen como `sdd:planificar`. Solo los comandos propios y `AGENTS.md` usan la forma con espacio de nombres.
- En una carpeta que leen varias herramientas (`.agents/skills` de Codex y Antigravity juntas, o `agents`/`generica`) la nota no puede
  afirmar nada de hooks ni agentes: lo deja condicionado.
- `core/engine-cli.js` sigue avisando «el engine correrá en modo stub» antes de salir con 6 (H12; lo fija
  `tests/motor-proveedor-neutral.test.js`). No se tocó.
- `@anthropic-ai/sdk` sigue en `dependencies`: es una decisión de dependencias para el dueño.
- El orden de credenciales, la herramienta que se instala sin señales y el vocabulario `opus`/`sonnet`/`haiku` no se tocan.
- De H15 quedan fuera (otros encargos) las referencias rotas dentro de `skills/`, `agents/` y `commands/`. No se borró ningún documento.
- `/forge ayuda`, que el cierre de `init` sigue proponiendo, delega en `sdd.ayuda`, que el perfil esencial no instala (H05, otro encargo).
- `fragua dispatch` carga `core/adapters/` **del proyecto actual** si existe (`cli/dispatch.js`, `cargarAdapters`): es anterior a este
  cambio, no está en la auditoría y ejecuta código de un repositorio ajeno. Queda anotado, sin corregir.

## Resultados

| Orden | Resultado |
|---|---|
| `node --test` de `salidas-honestas`, las cuatro que fallaban (y `referencia-cli`), `instalacion-*`, `instalador-invertido`, `doctor-*`, `agents-md*`, `adaptacion-garantias`, `enrutador-*`, `pruebas-por-anfitrion`, `consistency`, `release-safety`, `skills-*` afectadas, `construcciones-claude`, `anfitriones-claude`, `contenido-neutral`, `mapa-de-modulos`, `empaquetado` (pasada final) | 666 de 666 |
| Pasada ampliada (ciclo, gasto, integraciones, hooks, guardián instalado, escritura global, aprobaciones, documentación y otras), antes de los dos últimos arreglos | 2099 pruebas: 2089 pasan, 9 saltadas, 1 falla (`skills-solo-claude`: la nota había dejado de citar `effort-router`; corregido y repetida en la pasada final) |
| `npm run emular` | 26 instalaciones, 0 comprobaciones con fallo |
| `npm run typecheck` | salida 0 |
| Los tres `generar-*.mjs --verificar` | al día; 1282 variantes válidas, 65 avisos |

`npm test` completo **no** se ejecutó (lo corre el arquitecto). Las pruebas que necesitan Docker se saltan.

`npm run emular` fallaba ya en `2db82c1` (por lectura del guion: no tenía eventos para Antigravity, que sí registra hooks, y terminaba con `TypeError`). Se le añadieron los eventos de terminal de Antigravity y la lectura de su «deny».

## Texto para CHANGELOG e INDICE

### (a) CHANGELOG

```markdown
### Cambiado (2026-12-02; spec `2026-12-02-salidas-y-textos-instalados-honestos`, borrador)

- La orden habla de la herramienta instalada: el «siguiente paso» de `doctor`, `aprobar` y el cierre de `init` escriben los comandos como cada herramienta los invoca; los MCP opcionales se leen del archivo de cada herramienta y dejan de citar órdenes que no existen; «Modo» vuelve a decir la carpeta de Claude Code; el terminal de VS Code ya no cuenta como señal de Claude Code; `probar-modelo` no exige la clave de un proveedor concreto.
- Lo instalado deja de decir que «se escribió para Claude Code»: la nota de anfitrión, `AGENTS.md` y el resumen salen del perfil y de lo que quedó registrado (hooks, agentes nativos). El `AGENTS.md` de Gemini CLI usa `/sdd:<nombre>`.
- La sección de `CLAUDE.md` pasa a `## Fragua` (la antigua se sustituye; lo escrito después se conserva) y ya no anuncia `/forge.explicame`.
- `.sdd/docs/` recibe solo documentos de usuario, con sus enlaces resueltos.
- `forge dispatch` prepara el contexto para la herramienta instalada (adaptador `anfitrion`); `--adapter=speckit` sigue disponible.
- Los guiones `generar-*.mjs` rechazan una opción desconocida sin escribir.
- `npm run emular` vuelve a terminar (se rompía al llegar a Antigravity).
- Corregidas las cuatro pruebas que fallaban en la batería completa; `docs/referencia-cli.md` documenta `ruta-paquete`, `--con-mcp`, Antigravity, la lista de herramientas y la fusión de hooks.
```

### (b) Fila de `.sdd/INDICE.md`

```markdown
| `2026-12-02-salidas-y-textos-instalados-honestos` | Salidas de la orden y textos instalados que dicen la verdad en cualquier herramienta (H04, H08, H09, H15 y H17 en parte, H18 en parte) | borrador | implementada; ver verificación |
```

### (c) Frases para `docs/ANFITRIONES.md`

- «Los textos instalados en otra herramienta llevan una nota generada de su perfil: dice cómo se invocan los comandos, si hay agentes nativos y qué guardián y hooks posteriores quedaron registrados. Verificado por prueba sobre los archivos escritos (Codex, Gemini CLI, Zed); que la herramienta los use **no** está verificado.»
- «`fragua doctor` nombra las herramientas instaladas, lee los servidores MCP del archivo de cada una y escribe los comandos como cada una los invoca (verificado por prueba con Codex y con la función pura sobre los 13 perfiles).»
- «`.sdd/docs/` contiene solo la documentación de usuario.»

### Frases de otros documentos que este cambio vuelve falsas o verdaderas

- `docs/PLAN-AGNOSTICO.md:17`: «`forge dispatch` resuelve siempre a Claude Code o al traspaso» deja de ser cierto (documento de plan).
- `docs/referencia-cli.md`: corregidas en este cambio las filas de H12 que le correspondían (`run`, `doctor`, `init`).
