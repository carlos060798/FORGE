---
id: 2026-11-29-fuente-neutral-comandos
titulo: "Fuente neutral de comandos, agentes y skills: qué se adapta, cuánto cuesta y si compensa cambiar el modelo"
tamano: grande  # micro | pequeño | mediano | grande
estado: borrador  # sin aprobar: la aprobación es del dueño del proyecto
creada: 2026-11-29
actualizada: 2026-11-29
autor: humano  # humano | importado
constitucion_version: 1.1.0
etiquetas: [agnosticismo, comandos, skills, agentes, adaptacion, diseno]
---

# Especificación: Fuente neutral de comandos

> **Estado: borrador de DISEÑO, sin aprobar y sin implementar.** La aprobación y la ratificación son del dueño; ningún agente las marca. Este documento no cambia código ni los textos de `commands/`, `agents/` y `skills/`. ADR relacionado en estado «propuesta»: `ADR-40-fuente-neutral-de-comandos.md`.
>
> **Etiquetas de evidencia:** `[V]` verificado ejecutando o leyendo el código en la rama `tmp/f6b`; `[D]` deducido; `[NV]` no verificado (requiere la herramienta real); `[DOC]` lo dice `docs/ANFITRIONES.md` o un spike de `.sdd/especificaciones/2026-11-10-metodologia-agnostica/spikes/`, leído, no probado.

## 1. Contexto y motivación

La metodología vive en tres carpetas de Markdown: `commands/` (39), `agents/` (14) y `skills/` (31 skills). Están escritas para Claude Code, que además las lee **tal cual**: el plugin carga `commands/`, `agents/` y `skills/` directamente desde el paquete, sin pasar por el instalador `[D]` (`.claude-plugin/plugin.json`). Para las demás herramientas, el instalador las reescribe **por sustitución de texto** al copiarlas (`core/instalacion/adaptar-anfitrion.js`: `adaptarCuerpo`, `adaptarSkill`, `agenteARol`, `notaDeAnfitrion`, `SKILLS_SOLO_CLAUDE`; `core/instalacion/agentes-nativos.js`; `core/instalacion/skills-de-comandos.js`; filtro por `core/instalacion/perfiles.js`) `[V]`.

El dueño quiere un marco agnóstico en todos los niveles. La pregunta de este diseño es **si hace falta cambiar el modelo** (una fuente neutral con bloques por herramienta) o si basta con la adaptación por texto, mejor fijada por pruebas. Se mide primero y se decide después.

## 2. Estado real: qué hace hoy la adaptación `[V]`

`adaptarCuerpo` aplica, solo fuera de Claude Code: las órdenes `/sdd.x` y `/forge` pasan a la forma de invocar de la herramienta (con reglas distintas dentro de bloques de código y de spans en línea); `Task(` → `delegar_a_rol(`; `TodoWrite` → `mostrar_lista_de_tareas`; las líneas `/effort X` pasan a un comentario; la frase del hook `agent-memory.js` se sustituye por «anota tus decisiones en `.sdd/memoria/`»; los ids `claude-(opus|sonnet|haiku)-…` pasan a «alto», «medio» o «economico»; «Claude Code» → «tu herramienta de código»; `.claude/skills/` y `.claude/agents/` → la carpeta de la herramienta. `adaptarSkill` quita `allowed-tools` y `model` de la cabecera y antepone una nota de anfitrión con las equivalencias. `agenteARol` convierte cada agente en una skill `rol-<agente>`. `agentes-nativos.js` genera el agente propio de seis herramientas (Copilot, Cursor, Codex, opencode, Kiro, Gemini) con una tabla de nombres de herramienta y quita el shell a los agentes de solo lectura. `SKILLS_SOLO_CLAUDE` (cinco entradas: `indexar-proyecto`, `compresion-tokens`, `cache-audit`, `effort-router`, `sdd-crear-agente`) no se instala fuera de Claude Code.

Pruebas que ya fijan parte de esto: `tests/instalacion-anfitrion.test.js` (adaptación, sintaxis por herramienta, «Claude Code no cambia»), `tests/skills-solo-claude.test.js`, `tests/skills-estandar.test.js`, `tests/agentes-nativos.test.js`, `tests/instalacion-skills-comandos.test.js`.

## 3. Medición: cuánto del texto es propio de Claude Code `[V]`

Método reproducible: un script de Node que recorre los `.md` de las tres carpetas y cuenta coincidencias de las expresiones del Anexo A; otro que genera la versión adaptada para una herramienta (`prefijo "$"`, rutas de Codex) con las funciones reales del instalador (`comandoASkill` → `adaptarSkill`; `agenteARol`; sin las cinco skills solo de Claude) y cuenta lo que **sobrevive** a la adaptación, descontando la nota de anfitrión que se antepone. Medido el 2026-11-29 sobre la rama `tmp/f6b`.

### 3.1 Tamaño del corpus

| Carpeta | Archivos `.md` | Líneas |
|---|---|---|
| `commands/` | 39 | 8 124 |
| `agents/` | 14 | 2 731 |
| `skills/` | 41 (31 `SKILL.md` + 10 de referencias) | 7 415 |
| **Total** | **94** | **18 270** |

### 3.2 Construcciones propias de Claude Code en el texto fuente (ocurrencias / archivos)

| Construcción | `commands/` (39) | `agents/` (14) | `skills/` (41) |
|---|---|---|---|
| `Task(…)` (pseudocódigo de delegación) | 2 / 2 | 0 | 0 |
| `TodoWrite` | 2 / 1 | 0 | 0 |
| `/effort` | 5 / 1 | 0 | 0 |
| ids `claude-opus/sonnet/haiku-…` | 6 / 2 | 0 | 21 / 1 |
| «Claude Code» | 16 / 5 | 0 | 4 / 2 |
| `.claude/…` (rutas) | 1 / 1 (y 4 de `.claude-plugin/`) | 0 | 8 / 2 |
| `CLAUDE_PLUGIN_ROOT` | 2 / 1 | 0 | 0 |
| `claude-hooks/…` | 3 / 1 | 0 | 13 / 3 |
| `CLAUDE.md` | 5 / 1 | 0 | 0 |
| variables `CLAUDE_*` | 3 / 2 | 0 | 0 |
| hook `agent-memory.js` | 0 | 4 / 4 | 6 / 4 |
| «subagente(s)» | 2 / 1 | 0 | 4 / 1 |
| `$ARGUMENTS` / `$1` | 1 / 1 | 1 / 1 | 4 / 1 |
| **Subtotal del cuerpo** | **≈ 48 en 10 archivos** | **≈ 5 en 5 archivos** | **≈ 60 en 9 archivos** |
| Cabecera `allowed-tools:` | 39 / 39 | 0 | 31 / 31 |
| Cabecera `model:` | 1 / 39 | 14 / 14 | 14 / 31 |
| Cabecera `tools:` | 0 | 14 / 14 | 0 |

Lecturas:

- **Total aproximado: 113 ocurrencias en 24 de los 94 archivos (26 %), unas 0,6 por cada 100 líneas.** El 74 % de los archivos no contiene ninguna construcción propia de Claude Code en el cuerpo.
- **Las cabeceras sí son de Claude Code en todos los archivos** (`allowed-tools`, `model`, `tools`), pero la adaptación ya las trata de forma estructural (se quitan o se traducen), no por texto.
- **La mayor parte de las ocurrencias de `skills/` está en skills que no se instalan fuera de Claude Code:** `effort-router` (las 21 de ids `claude-*`), `cache-audit` (7 de las 8 rutas `.claude/`), `indexar-proyecto` y `compresion-tokens` (`claude-hooks/`). En las 27 skills instalables quedan unas pocas.
- **Las referencias `/sdd.x` y `/forge` son 677** (521 en comandos, 20 en agentes, 136 en skills, en 75 archivos): no son «propias de Claude Code» sino de sintaxis de invocación, y ya se resuelven por prefijo de herramienta. Son el 80 % del trabajo real de la adaptación y el caso mejor cubierto por las pruebas.

### 3.3 Lo que sobrevive a la adaptación (texto instalado en otra herramienta, sin la nota) `[V]`

| Artefacto instalado | Qué queda | Ejemplo real |
|---|---|---|
| `commands/` → skills `sdd-*` (39) | «Claude» suelto 16/5 (casi todo es el asistente, no la herramienta); `CLAUDE_*` 3/2; `.claude…` 5/2; `claude-hooks/` 3/1; «subagente» 2/1; `$ARGUMENTS` 1/1; `agent-memory` 1/1 | `sdd.configurar:242: CLAUDE_CODE_EFFORT_LEVEL=xhigh claude` (una orden de Claude en una skill de otra herramienta) |
| `skills/` → 27 skills instaladas | `agent-memory.js` 5/3 (frases que el sustituto no reconoce); «subagente» 4/1; «Claude» 1/1 | `adr-indexer:26: Hook \`agent-memory.js\` detecta comentarios con patrón…` (el hook no existe fuera de Claude Code) |
| `agents/` → 14 roles `rol-*` | nada de lo anterior; solo nombres de herramienta en el metadato `forge-herramientas` y 1 `$ARGUMENTS` | — |

**Un caso en que la sustitución produce una afirmación falsa:** `sdd.construir:68`, tras adaptar, dice «`# tu herramienta de código expone $CLAUDE_PLUGIN_ROOT con la raíz del plugin instalado.`», mientras que el texto fuente decía «Claude Code expone…». La regla «Claude Code → tu herramienta de código» convirtió una afirmación verdadera sobre Claude en una **falsa** sobre una herramienta que no se nombra (Principio XI, honestidad documental).

**Resumen de lo que sobrevive:** **15 renglones** (más 9 de `sdd.crear-agente`, que no se instala fuera de Claude Code, y las menciones sueltas a «Claude» como asistente) repartidos en **7 artefactos instalables** de unos 79 (3 comandos —`sdd.analizar`, `sdd.configurar`, `sdd.construir`— y 4 skills —`adr-indexer`, `memory-compactor`, `observabilidad-consumo`, `orquestacion-ptc`—). Es decir, **alrededor del 9 % de los artefactos instalados** conserva texto que no aplica.

### 3.4 Lo que la medición NO dice

- No dice que lo adaptado **funcione** en otra herramienta: eso depende de cosas que ninguna prueba de texto toca. Ninguna herramienta está probada en real (`docs/ANFITRIONES.md`). Por ejemplo, la sustitución de argumentos (`$ARGUMENTS`, `$1`) solo está documentada en opencode, en los `custom prompts` de Codex (marcados obsoletos) y en las skills de la CLI de Kiro (con `$ARGUMENTS` y `${N}`); Gemini usa `{{args}}` en sus comandos TOML `[DOC]`. Las skills no documentan una sustitución portable.
- No dice cuántos de esos 15 renglones **dañan** una sesión real: algunos son decorativos (una mención a Claude) y otros inertes (una orden que no se ejecuta). Nadie ha medido un fallo atribuible al texto residual.
- La pérdida más grande al pasar a otra herramienta no es textual sino **semántica**: no hay subagentes con contexto aislado ni paralelismo (se pasa a roles secuenciales en la misma conversación), no hay `Task`, ni `TodoWrite`, ni hooks `PostToolUse` salvo los de `--con-hooks`. Ninguna alternativa de este documento arregla eso.

## 4. Alternativas

### Alternativa (a): seguir con la adaptación por texto, y fijar con pruebas lo que se garantiza

Sin tocar fuentes ni el instalador. Se añaden pruebas que dicen, en un solo lugar, qué se garantiza y qué se reconoce como residuo:

- **Garantía por herramienta:** para cada una de las 11 claves de integración que no son `claude`, ninguna skill, comando ni rol instalado contiene, fuera de la nota: `Task(`, `TodoWrite`, líneas `/effort`, ids `claude-*`, `.claude/skills|agents/`, «Claude Code», `allowed-tools` ni `model:` en la cabecera, ni frases del tipo «tu herramienta de código (expone|usa|tiene|define) …».
- **Residuos declarados con cifra:** una lista `residuos-conocidos` con archivo, construcción y número (los 15 renglones de §3.3). La prueba falla si aparece uno **nuevo** o si el número **sube**; cuando baja, se pide actualizar la lista (un trinquete).
- **Inventario del fuente:** un baseline de las ocurrencias de §3.2 por archivo. Un comando nuevo con `Task(` o con un id de modelo falla hasta que alguien lo clasifique como «resuelto por la adaptación» o «residuo».
- **Invarianza de Claude Code:** un hash del contenido que el instalador copia a `.claude/` o que el plugin lee, igual al del fuente. Es la prueba más importante para el requisito «Claude Code no debe cambiar».

| Dimensión | Valoración |
|---|---|
| Esfuerzo | **S a M** (una sesión). Solo tests nuevos y un archivo de baseline |
| Riesgo de regresión para Claude Code | **Nulo por construcción**: no se toca ninguna fuente ni el instalador de Claude; las pruebas lo vigilan |
| Beneficio medible para otras herramientas | **Bajo y de prevención**: no corrige los 15 renglones; impide que crezcan y que una sustitución produzca una afirmación falsa sin que nadie lo vea. Hace comprobable la frase de `docs/ANFITRIONES.md` «la adaptación es textual» |
| Pruebas que lo protegen | las de arriba; más `tests/instalacion-anfitrion.test.js` y `tests/skills-solo-claude.test.js` tal como están |

### Alternativa (b): fuente neutral con bloques por herramienta y migración gradual

Cada comando, agente y skill se escribe en una forma neutral, con marcadores por anfitrión que el instalador resuelve (por ejemplo, un bloque «solo claude» y otro «resto de herramientas»), y se migra archivo por archivo.

**Restricción clave `[D]`:** Claude Code lee `commands/`, `agents/` y `skills/` **crudos** (modo plugin), sin instalador. Si los marcadores están en esos archivos, Claude ve los bloques de las demás herramientas dentro de su contexto (aunque estén en comentarios HTML): cambia lo que el modelo lee, que es exactamente lo que no debe cambiar, y gasta tokens. Por tanto la fuente neutral tendría que vivir **aparte** (`fuentes/`) y `commands/`, `agents/` y `skills/` pasarían a ser **salida generada y versionada** (como ya lo es `skills-generadas/` con `scripts/generar-skills.mjs --verificar`), con una comprobación en CI de que la salida de Claude es idéntica byte a byte al archivo actual durante la migración.

| Dimensión | Valoración |
|---|---|
| Esfuerzo | **L a XL** (cuatro a seis sesiones): gramática y analizador de marcadores; generador y `--verificar`; migración de unos 24 archivos con construcciones propias de Claude (y la decisión sobre los 70 restantes, que podrían quedar como están); cambio de flujo de edición para quien contribuye; documentación; CI |
| Riesgo de regresión para Claude Code | **Medio** mientras dure la migración: cada archivo migrado tiene que producir la misma salida para Claude; el riesgo se acota con una prueba de igualdad por archivo, pero cualquier error de generador toca a todos. Alto si se opta por marcadores dentro de los archivos actuales |
| Beneficio medible para otras herramientas | **Marginal sobre (a) y la variante (c)**: elimina los mismos 15 renglones y el riesgo de sustituciones falsas, pero (c) lo consigue sin cambiar el modelo. El beneficio adicional es arquitectónico (adiós a las expresiones regulares), no de resultado para el usuario, y **no se puede medir hoy** porque ninguna herramienta está probada en real |
| Pruebas que lo protegen | igualdad byte a byte de la salida de Claude con el fuente actual (instantánea por archivo); `generar-fuentes --verificar` en CI; la garantía y el trinquete de (a); prueba del analizador (bloques sin cerrar, anidados, anfitrión desconocido: falla cerrado) |

### Alternativa (c): catálogo declarativo de transformaciones por archivo y sección (sin marcadores)

Las fuentes **no cambian**. Las reglas ad hoc de `adaptarCuerpo` se consolidan en un catálogo (`core/instalacion/` , por ejemplo `construcciones-claude.js`) donde cada construcción tiene un identificador, su detector, qué hace en cada clase de herramienta y su ejemplo de prueba; y se añade un segundo catálogo **por archivo y sección** para lo que no es una sustitución de palabras: «en `sdd.configurar`, omitir la sección “Esfuerzo”», «en `sdd.construir`, sustituir el bloque de `CLAUDE_PLUGIN_ROOT` por una instrucción neutral», «en `adr-indexer`, sustituir el párrafo del hook». Las secciones se localizan por su encabezado (determinista), no por marcadores en el archivo, de modo que **Claude Code recibe exactamente los mismos bytes**.

| Dimensión | Valoración |
|---|---|
| Esfuerzo | **M** (una a dos sesiones): catálogo, siete entradas por archivo (§3.3), y la prueba de que cada entrada actúa sobre el encabezado que dice |
| Riesgo de regresión para Claude Code | **Nulo para las fuentes y para lo que lee el plugin**; el instalador de Claude no usa el catálogo (la prueba «Claude Code no cambia» ya existe) |
| Beneficio medible para otras herramientas | **Concreto y acotado**: los 15 renglones de 7 artefactos pasan a 0 (o a una lista de residuos declarados mínima), y la sustitución que hoy produce una afirmación falsa se elimina. Se mide con el mismo script de §3 |
| Pruebas que lo protegen | las de (a); una prueba por entrada (el encabezado existe y la sección desaparece o cambia); una prueba que falla si un encabezado del fuente cambia y la entrada deja de aplicar (el catálogo no se vuelve letra muerta) |
| Riesgo propio | acoplamiento a los encabezados: si alguien renombra la sección, la entrada deja de aplicar; la prueba anterior lo detecta |

### Alternativa (d): no hacer nada más que (a)

Es una opción legítima y se evalúa como tal: (a) ya cuesta poco, protege el requisito de Claude y evita que el problema crezca. Lo que no hace es limpiar los 15 renglones.

## 5. Recomendación

**Recomiendo (a) ahora, con (c) solo si el dueño decide promover alguna herramienta a «probada» y quiere que su texto sea limpio; y no recomiendo (b).** Razones, sin adorno:

1. **El problema medido es pequeño.** 24 de 94 archivos, unas 113 ocurrencias en 18 270 líneas; tras la adaptación, 15 renglones en 7 artefactos instalables (≈ 9 %). Un cambio de modelo de fuente para eso es desproporcionado.
2. **(b) choca con una restricción real:** Claude Code lee las fuentes crudas. Para respetar «Claude Code no debe cambiar» habría que invertir la dirección (fuente neutral aparte, carpetas actuales generadas), con un coste de contribución permanente. El único beneficio que (b) añade sobre (c) es arquitectónico y no se puede medir hoy.
3. **El valor real para otras herramientas está en la prueba por herramienta (§3.4), que ninguna alternativa de texto sustituye.** Hasta que una herramienta se pruebe en real, pulir 15 renglones no cambia ninguna fila de «sin probar» de `docs/ANFITRIONES.md`.
4. **(a) tiene la mejor relación valor/coste y es el prerrequisito de (c) y de (b):** sin un baseline y una prueba de invarianza de Claude no se puede cambiar nada de forma segura.
5. **Si el dueño no va a probar ninguna herramienta en real a corto plazo, «(a) y nada más» (d) es una decisión razonable.** Lo digo expresamente: (c) tiene sentido sobre todo si acompaña a esas pruebas.
6. **Reabrir (b) solo si** aparecen defectos reales atribuibles a la sustitución de texto en una herramienta probada, o si el número de construcciones propias de Claude crece de forma sostenida (el trinquete de (a) lo mostraría).

Cosas **que no** debe hacer ninguna de las alternativas: inventar que una herramienta soporta algo (`docs/ANFITRIONES.md` es el límite de lo afirmable); subir a «probado» una fila sin prueba manual; ni tocar `commands/`, `agents/` o `skills/` para quitar construcciones de Claude, porque eso cambiaría lo que Claude lee.

## 6. Criterios de aceptación (de la alternativa recomendada, (a); los de (c) se marcan)

- [ ] **CA-N01** (garantía por herramienta): para cada clave de integración distinta de `claude`, ninguna skill, comando ni rol generado contiene, fuera de la nota de anfitrión, las construcciones prohibidas de §4(a); la prueba recorre las 11 claves y los tres tipos de artefacto.
- [ ] **CA-N02** (residuos con cifra): existe una lista de residuos conocidos (archivo, construcción, cantidad) igual a la medida en §3.3 (o menor); la prueba falla si aparece uno nuevo o si una cantidad sube, y pide actualizar la lista cuando baja.
- [ ] **CA-N03** (inventario del fuente): el baseline de §3.2 por archivo existe; añadir `Task(`, `TodoWrite`, `/effort`, un id `claude-*`, `.claude/` o `CLAUDE_*` a un archivo sin clasificarlo hace fallar la prueba.
- [ ] **CA-N04** (Claude no cambia): para la integración `claude`, el contenido instalado de `commands/`, `agents/` y `skills/` es idéntico, por hash, al del paquete; ninguna prueba de adaptación se ejecuta sobre esa ruta.
- [ ] **CA-N05** (sin afirmaciones falsas): ninguna salida adaptada contiene una frase en que «tu herramienta de código» sea sujeto de un verbo que describe una capacidad de Claude Code (`expone`, `inyecta`, `define`, `carga`); la prueba usa una lista de patrones y se documenta como límite que no detecta todo.
- [ ] **CA-N06** (solo en (c)): para cada entrada del catálogo por archivo, la prueba comprueba que el encabezado existe en el fuente y que la sección desaparece o cambia en la salida adaptada, y que la salida de Claude no cambia.
- [ ] **CA-N07** (solo en (c)): tras aplicar el catálogo, el script de medición de §3.3 da 0 renglones residuales en los 7 artefactos o una lista de residuos declarados menor que la de CA-N02.
- [ ] **CA-N08** (honestidad documental): `docs/ANFITRIONES.md` dice qué se garantiza (lo de CA-N01), qué queda como residuo y que **ninguna herramienta está probada**; no se afirma que lo adaptado funcione.

## 7. Archivos a cambiar y pruebas

| Alternativa | Archivos nuevos | Archivos modificados | Pruebas nuevas |
|---|---|---|---|
| (a) | `tests/adaptacion-garantias.test.js`, `tests/baseline-construcciones-claude.json`, `tests/ayudas/medir-construcciones.js` (el contador de §3, reutilizable) | ninguno de código; `docs/ANFITRIONES.md` (una línea, tras la fase 4) | CA-N01 a N05 |
| (c) | `core/instalacion/construcciones-claude.js`, `core/instalacion/transformaciones-por-archivo.js` | `core/instalacion/adaptar-anfitrion.js` (usa el catálogo en `adaptarCuerpo`, `adaptarSkill`, `agenteARol`), `core/instalacion/agentes-nativos.js` (usa `adaptarCuerpo`) | CA-N06, N07, y las de (a) |
| (b) | `fuentes/…` (neutrales), `scripts/generar-fuentes.mjs`, gramática y analizador | `commands/`, `agents/`, `skills/` pasan a ser salida generada; `package.json` (script, `files`), CI | igualdad de la salida de Claude por archivo, analizador, `--verificar` |

Las pruebas son con directorios temporales y sin modelo (`AGENTS.md`).

## 8. Riesgos

| Riesgo | Alternativa | Mitigación |
|---|---|---|
| El baseline congela más de lo debido y frena cambios legítimos | (a) | la lista se actualiza por commit explícito; el trinquete solo falla ante lo **nuevo** |
| Una sustitución sigue produciendo una afirmación falsa que el patrón de CA-N05 no cubre | todas | la lista de patrones es un mínimo; se declara el límite; revisión humana de lo adaptado en la primera prueba real |
| Renombrar un encabezado deja la entrada sin efecto | (c) | CA-N06 |
| Contribuir a la fuente neutral se vuelve más difícil; la salida generada y la fuente divergen | (b) | `--verificar` en CI; documentar el flujo |
| Cambiar `adaptar-anfitrion.js` mientras otra fase edita los mismos comandos | (c), (b) | tomar el baseline **después** de la fase 5 del plan MVP (§9) |
| Falsa sensación de agnosticismo: «el texto está limpio» ≠ «funciona en esa herramienta» | todas | §3.4 y CA-N08 |

## 9. Desglose en tareas

Esfuerzo: S = menos de media sesión, M = una sesión, L = más de una. «Fase previa» es la fase del plan MVP (`C:\Users\usuario\.claude\plans\hidden-conjuring-raven.md`) que debe estar **fusionada** antes. Estado de la rama de partida `tmp/f6b`: ya incluye 1A, 2A, 2B, 2C y 3 `[V]`; **no** 1B, 4 ni 5. Las fases 4 y 5 editan los archivos que mide el baseline (`commands/forge.md`, `sdd.crear-app.md`, `sdd.modo.md`, `sdd.qa.md`, `skills/modo-guiado`, `skills/deploy-vercel`, `docs/ANFITRIONES.md`), por eso el baseline va después.

### Alternativa (a), recomendada

| Id | Tarea | Archivos | Depende de | Esfuerzo | Fase previa |
|---|---|---|---|---|---|
| T1 | Decidir entre (a), (a)+(c), (b) o (d) | este documento | — | S (dueño) | — |
| T2 | Contador reutilizable de construcciones (el de §3, con los patrones del Anexo A) | `tests/ayudas/medir-construcciones.js` | T1 | S | F0 |
| T3 | Prueba de invarianza de Claude (CA-N04) | `tests/adaptacion-garantias.test.js` | T2 | S | F0 |
| T4 | Prueba de garantía por herramienta y residuos con cifra (CA-N01, N02, N05) | mismo archivo | T2 | M | F0 (los residuos medidos hoy valen; se re-miden tras F5) |
| T5 | Baseline del fuente y trinquete (CA-N03) | `tests/baseline-construcciones-claude.json`, el mismo archivo de pruebas | T4 | S | **F5 fusionada** (para no congelar archivos que F5 edita) |
| T6 | Línea veraz en `docs/ANFITRIONES.md` (CA-N08) | `docs/ANFITRIONES.md` | T4 | S | **F4 fusionada** |

### Alternativa (c), sobre (a)

| Id | Tarea | Archivos | Depende de | Esfuerzo | Fase previa |
|---|---|---|---|---|---|
| T7 | Catálogo de construcciones: mover las reglas de `adaptarCuerpo` a datos, sin cambiar la salida | `core/instalacion/construcciones-claude.js`, `adaptar-anfitrion.js` | T4 | M | F5 (por conflicto con ediciones de comandos) |
| T8 | Catálogo por archivo y sección: los 7 artefactos de §3.3 | `core/instalacion/transformaciones-por-archivo.js`, `adaptar-anfitrion.js` | T7 | M | F5 |
| T9 | Pruebas de entradas y de que el catálogo no es letra muerta (CA-N06, N07) | `tests/adaptacion-garantias.test.js` | T8 | S | F5 |
| T10 | Bajar la lista de residuos de T4 al nuevo valor | baseline | T9 | S | — |

### Alternativa (b), solo si el dueño la elige pese a la recomendación

| Id | Tarea | Archivos | Depende de | Esfuerzo | Fase previa |
|---|---|---|---|---|---|
| T11 | Especificar la gramática de marcadores y el comportamiento ante errores (falla cerrado) | spec nueva | T1 | M | F5 |
| T12 | Analizador y generador con `--verificar` | `scripts/generar-fuentes.mjs`, `core/instalacion/` | T11 | M | F5 |
| T13 | Piloto: migrar 3 archivos (`sdd.configurar`, `sdd.construir`, `adr-indexer`) con igualdad byte a byte para Claude | `fuentes/…`, salida generada | T12 | M | F5 |
| T14 | Migrar el resto de los 24 archivos | `fuentes/…` | T13 | L | F5 |
| T15 | CI, guía de contribución, `package.json`, documentación | `.github/`, `docs/` | T14 | M | F4 |

### Pasos que no se pueden hacer sin la herramienta real (todas las alternativas)

| Id | Tarea | Esfuerzo | Quién |
|---|---|---|---|
| T16 | Instalar una skill adaptada en una herramienta real y comprobar que se descubre, se invoca con el prefijo documentado y se ejecuta; sustitución de argumentos | L | dueño, herramienta real |
| T17 | Medir si algún renglón residual causa un fallo observable | M | dueño, tras T16 |

## 10. Decisiones que quedan del dueño

- **D1.** Elegir: (a) sola, (a) con (c), (b) o (d). Recomendación: (a), y (c) solo si se van a hacer las pruebas reales.
- **D2.** Si, de adoptarse (b), `commands/`, `agents/` y `skills/` pasan a ser salida generada (cambia el flujo de contribución y la ruta del plugin).
- **D3.** Si los 15 renglones de §3.3 se consideran un defecto que corregir ya o una limitación declarada hasta la primera prueba real.
- **D4.** Qué herramienta se prueba primero en real, que es lo que da valor a (c) y desbloquea T16.
- **D5.** Aceptar o rechazar ADR-40 y esta especificación.

## Anexo A: expresiones usadas en la medición

Contadas sobre todos los `.md` de `commands/`, `agents/` y `skills/` (incluidas las referencias de las skills): `\bTask\(`; `\bTodoWrite\b`; `(?<![\w./-])\/effort\b`; `\bclaude-(opus|sonnet|haiku)-\d`; `\bClaude Code\b`; `\.claude\/`; `CLAUDE_PLUGIN_ROOT`; `claude-hooks\/`; `CLAUDE\.md`; `\bCLAUDE_[A-Z_]+`; `agent-memory\.js`; `subagent|subagente` (sin distinguir mayúsculas); `\$ARGUMENTS|\$[1-9]\b`; cabeceras `^allowed-tools:`, `^model:`, `^tools:`; referencias `(?<![\w./-])\/(sdd\.[a-zñ-]+|forge)\b`. El «Claude» suelto es `\bClaude\b(?! Code)`. Los residuos se miden sobre la salida de `comandoASkill` + `adaptarSkill`, `adaptarSkill` de cada `SKILL.md` instalable y `agenteARol`, con `prefijo "$"` y `rutas {skills: ".agents/skills", agentes: ".codex/agents"}`, quitando la nota de anfitrión. Los números del cuerpo son aproximados en cuanto a que los patrones pueden contar un mismo renglón con dos construcciones; el total por archivo («24 de 94») cuenta cada archivo una vez.
