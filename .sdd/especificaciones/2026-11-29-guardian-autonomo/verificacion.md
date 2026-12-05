# Verificación: Guardián autónomo en el proyecto (T2 a T11, T13, T14 y T9; T12 no se hizo)

> **Estado: verificación sin aprobar.** La spec y el ADR-39 siguen en borrador/propuesta: la aprobación es del dueño y ningún agente la marca. F6-G1 hizo T2 a T6 y T8; F6-G2 (esta versión) hizo T7 (`init`/`update`), T13 (emulación e instalación real con el paquete empaquetado), T11 (`doctor`), T10 (identidad restrictiva, D4 propuesta), T9 (spike) y T14 (documentación). **No se hizo T12** (fusionar la clave `hooks` de un `.gemini/settings.json` ajeno) ni el modo de anclaje `absoluto` por línea de comandos (`--hooks-anclaje`): existe `ordenAutonoma(..., { anclaje: "absoluto" })` pero `init` no lo ofrece. **T15 es del dueño** (herramienta real).
>
> Etiquetas: `[V]` verificado por una prueba de este repositorio; `[NV]` no verificado (requiere la herramienta real o la segunda mitad).

## Decisiones del dueño: se usaron las PROPUESTAS de la spec, pendientes de confirmar

Mientras el dueño no decida, el código usa lo que la spec propone. Todo es configurable o se cambia en un solo sitio.

| Decisión | Lo que hace el código hoy | Dónde cambiarlo |
|---|---|---|
| D1 versionar `.fragua/guardian/` en git | No se hace nada especial: la carpeta queda versionable y `init` no la añade a `.gitignore` (solo lo haría el anclaje absoluto, que `init` no ofrece todavía) | `copiarGuardianAutonomo` en `cli/comandos/instalar.js` |
| D2 nombre y ubicación | `.fragua/guardian/` (`DIR_GUARDIAN` y `DIR_GUARDIAN_AUTONOMO`) | dos constantes y la ruta crítica de `guardian-reglas.js` |
| D3 anclaje y envoltorio | anclaje `relativo` por defecto, `absoluto` disponible; el envoltorio `\|\| exit 2` **no** se activa por defecto y solo se acepta en Gemini, Codex y Windsurf | `ordenAutonoma` (parámetros `anclaje` y `envoltorio`) |
| D5 copia vieja pero íntegra | solo avisa (`estado: "vieja"`), nunca bloquea | `verificarCopia` y `entrada.js` |
| D4 regla de conflicto de identidad restrictiva | **Implementada como propuesta** (T10, commit aparte, revertible): basta que una fuente nombre a un agente de solo lectura. Cambia la decisión de solo lectura de `pre-tool-guard.js`; `agenteActivo()` no cambia | `identidadesDelAgente` en `claude-hooks/shared/entorno.js` y su uso en `pre-tool-guard.js` |

## Criterios de aceptación

| Criterio | Estado | Prueba |
|---|---|---|
| **CA-A01** copia y sello en las seis herramientas | **`[V]`** con `init` real: `init --integracion <x> --con-hooks` deja `.fragua/guardian/` con `SELLO.json` cuyos hashes coinciden y un hook que apunta a `entrada.js`, en las seis; `update` lo conserva; dos integraciones acumulan sus nombres en el sello | `tests/guardian-autonomo-instalacion.test.js`, `tests/guardian-autonomo.test.js` |
| **CA-A02** la orden no depende de `fragua` y arranca con solo `node` | **`[V]`** para cinco herramientas con orden (Cursor, Copilot, Gemini, Codex, Windsurf), ejecutada por un intérprete de comandos con `PATH` que solo contiene el directorio de `node`: 0 para lo benigno y 2 para `.env`, `rm -rf .claude`, escritura en `.fragua/guardian/` y JSON ilegible; con control negativo (ruta equivocada → no arranca). opencode se prueba en CA-A14 | idem (CA-A02 y CA-A03) |
| **CA-A03** paridad | **`[V]`** `entrada.js` da el mismo veredicto que `fragua guardian evaluar --anfitrion <x>` en los cuatro casos comparables de cada una de las cinco herramientas, y el hook de Claude da el mismo para la misma orden. opencode: el plugin envía el evento ya traducido, no comparado aquí | idem |
| **CA-A04** cierre de importaciones | **`[V]`** cada importación relativa de lo que se copia resuelve dentro de la copia y el resto es `node:*`; un módulo nuevo en `shared/` importado por `pre-tool-guard.js` se copia solo (la lista se deriva) | idem (CA-A04) |
| **CA-A05** falla cerrado | **`[V]`** con `pre-tool-guard.js` borrado, un módulo de `shared/` borrado, un hash alterado, `SELLO.json` ausente o ilegible, `entrada.js` sale con 2 y nombra `fragua update`. La memoria sale con 0 y avisa | idem (CA-A05) |
| **CA-A06** copia vieja funciona; `doctor` la marca | **`[V]`** con el sello de una versión anterior `entrada.js` da 0 o 2 según el evento, y `doctor` real dice «vieja», nombra `fragua update` y NO la suma a los problemas | `tests/guardian-autonomo.test.js` (CA-A06), `tests/doctor-guardian-autonomo.test.js` |
| **CA-A07** `update` atómico y migración | **Parcial `[V]`**: `update` reescribe la copia completa (restaura un archivo alterado) y limpia un `.fragua/guardian.nuevo` dejado por una interrupción simulada; el hook con la orden legada que generó Fragua se migra en las seis herramientas; uno editado a mano no se toca y se imprime la orden nueva; `update` repetido no cambia nada. **No probado:** una interrupción real a mitad del renombrado (la atomicidad descansa en `renameSync`) | `tests/guardian-autonomo-instalacion.test.js` |
| **CA-A08** `doctor` | **`[V]`** distingue «al día», «vieja», «modificada o incompleta» y «ausente» (nombrando los archivos), ejecuta la orden registrada desde la raíz (benigno 0, peligroso 2) y desde una subcarpeta (información, no fallo), comprueba `node` en el `PATH`, y para las instalaciones nuevas ya no avisa por `fragua`. La orden solo se ejecuta si es exactamente la forma que escribe Fragua. **No hecho:** comparar el sello de `.fragua/guardian` con el de `.claude/hooks` (la copia de Claude no tiene sello) | `tests/doctor-guardian-autonomo.test.js`, `tests/doctor-agnostico.test.js`, `tests/doctor-instalacion.test.js` |
| **CA-A09** `.fragua/guardian/` ruta crítica | **`[V]`** `esRutaCriticaDelGuardian` la reconoce (barras de las dos formas) con `guardian.nuevo` y `guardian.viejo`; borrar o mover `.fragua` o `.fragua/guardian` se trata como tocar una ruta crítica; la escritura se bloquea en las cinco herramientas con orden y en el plugin de opencode. Comprobado revirtiendo el cambio: las pruebas se ponen rojas | idem (CA-A09 y matriz) |
| **CA-A10** identidad | **`[V]`** `--agente` (también `Revisor` y `plugin:revisor`) aplica las guardas sin `CLAUDE_AGENT_NAME` ni `FRAGUA_AGENTE`; **regla restrictiva (D4, PROPUESTA pendiente del dueño):** si cualquiera de `FRAGUA_AGENTE`, `FORGE_AGENTE`, `CLAUDE_AGENT_NAME` o `--agente` nombra a un agente de solo lectura rigen sus guardas; `agenteActivo()` no cambia (lo usan actor y memoria). El aviso AG-01 nombra las tres vías. **Regla vigente que cambia:** antes `FRAGUA_AGENTE` y `FORGE_AGENTE` distintas dejaban las guardas desactivadas y `FRAGUA_AGENTE` tapaba a `CLAUDE_AGENT_NAME`; también cambia el comportamiento provisional de F6-G1 (`--agente` y otra identidad bloqueaban todo). Es un commit aparte, revertible | `tests/guardian-identidad-restrictiva.test.js`, `tests/guardian-autonomo.test.js` |
| **CA-A11** no regresión de Claude | **`[V]`** `init` con la integración `claude` no crea `.fragua/` y deja en `.claude/hooks/` lo de antes (la «foto» de `instalacion-equivalencia` excluye solo los cuatro archivos propios de la copia autónoma); `guardian-cierre-c07`, `hook-instalado` y `hooks-contract` pasan sin modificarse; la emulación (`npm run emular`, 24 instalaciones) ejecuta el guardián de Claude igual que antes. El cambio de T10 sí toca `pre-tool-guard.js` (lo que decide la identidad) y `shared/entorno.js` (función nueva): las pruebas de identidad existentes siguen verdes | `tests/guardian-autonomo-instalacion.test.js`, `tests/instalacion-equivalencia.test.js`, `scripts/emular-instalacion.mjs` |
| **CA-A12** compatibilidad | **`[V]`** `fragua guardian evaluar` y `fragua memoria registrar` conservan salidas y códigos: `guardian-cli`, `hooks-anfitrion`, `guardian-anfitriones-matriz` y `mcp-guardian` pasan sin cambios | esas pruebas |
| **CA-A13** documentación | **Parcial `[V]`**: `docs/hooks.md`, `docs/GARANTIAS-Y-LIMITES.md`, `SECURITY.md`, `docs/contrato/evento-herramienta.md` y la fila del guardián de `docs/ANFITRIONES.md` dicen que el anclaje es `[NV]`, qué herramientas fallan abiertas, que la identidad automática no existe fuera de Claude Code y que nada está probado en una herramienta real; las notas que imprime `init` ya eran honestas (F6-G1). No hay una prueba que fije el texto: lo cubre `docs-sin-afirmaciones-retiradas` solo para los textos retirados | revisión manual + `tests/docs-sin-afirmaciones-retiradas.test.js` |
| **CA-A14** plugin de opencode | **`[V]`** el plugin ancla la ruta con `import.meta.url`, comprueba `existsSync` y lanza con un mensaje claro si falta el guardián; no lanza ante un evento benigno, lanza ante `rm -rf .claude` y ante una escritura en `.fragua/guardian/`. **`[NV]`** que opencode lo cargue como ESM y que un `throw` bloquee | `tests/guardian-autonomo.test.js` (CA-A14) |

## Lo que cambió fuera de lo previsto en la spec (y por qué)

- **`entrada.js` importa solo `node:*` de forma estática** y carga el resto con `import()` dentro de un `try`. La spec decía que una copia a medias sale con 2; con importaciones estáticas, un módulo ausente hace que `node` salga con 1 (que Gemini, Codex y Windsurf tratan como «dejar pasar»).
- **Se añadieron a la copia `guardian-anfitrion.js` y `shared/sello-guardian.js`**, que el diseño no listaba: la lógica común y la verificación del sello tienen que vivir dentro de la copia.
- **`cli/comandos/instalar.js`** (T7): `instalarHookDeGuardian` copia el guardián (`copiarGuardianAutonomo`: sin escribir a través de un enlace en `.fragua`, sello acumulando las herramientas) y registra la orden autónoma; migra solo el hook que escribió Fragua con la orden legada. Si la copia falla, el hook no se registra y la instalación sale con error.
- **`ordenDeGuardian` sigue siendo la orden legada** (`fragua guardian evaluar …`, la reconocen `doctor` y la migración); `init` registra `hookAutonomo(...)`. `doctor` lleva ahora `core/instalacion/prueba-guardian.js` (eventos de prueba por herramienta).

## Medido

- Verificar el sello (12 archivos): unos 7 ms por llamada; `entrada.js` con Node ya arrancado cuesta lo que arrancar un proceso más (unos 270 ms por evento frente a unos 130 ms de `pre-tool-guard.js` solo, en esta Windows, con dos procesos). No hace falta reducir la comprobación a dos archivos; la medición es de una sola máquina.

## No verificado (requiere la herramienta real; ver §9 de la spec)

Directorio de trabajo e intérprete con que cada herramienta lanza el hook (por tanto, que `|| exit 2` funcione), `node` en el `PATH` de una instalación de escritorio, la semántica real de fallo, la confianza que pide Codex, la forma exacta de cada evento, que opencode cargue el plugin como ESM, si algún evento trae el nombre del agente, y la doble evaluación en Cursor y Copilot junto a una instalación de Claude. **Ninguna herramienta distinta de Claude Code está probada.**

## Pendiente (no hecho en esta pasada)

- **T12:** fusionar la clave `hooks` de un `.gemini/settings.json` ajeno (hoy «si existe, no se toca» y se imprime la orden).
- **Anclaje `absoluto` desde `init`** (`--hooks-anclaje absoluto`, `.gitignore` del archivo): la función `ordenAutonoma` lo soporta, la instalación no lo ofrece. Es el plan B si una herramienta no lanza el hook desde la raíz.
- **Comparar sellos de Claude y de otra herramienta en `doctor`** (la copia de Claude no tiene sello).
- **Doble evaluación en Cursor y Copilot** (`[NV]`): no se resuelve por adelantado.
- **T15, pruebas manuales por herramienta (del dueño):** sin ellas ninguna fila de `docs/ANFITRIONES.md` puede decir «probado». El spike `spikes/hooks-por-agente-copilot-kiro.md` lista qué probar en Copilot y Kiro.
- **Decisiones del dueño aún abiertas:** D1 a D7 (en especial D4, regla de conflicto restrictiva, ya implementada como propuesta y revertible).
