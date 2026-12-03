# Especificación: skills conformes al estándar y sin scripts de Claude Code (B6)

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-02
> Relacionada con: spec `2026-12-01-independencia-del-anfitrion` (inventario §1: `allowed-tools` con comas en 31 skills y cinco skills que dependen de scripts de `guardian/`; R002 y D1/D3 del dueño); ADR-44 (propuesta); spec `2026-11-10-metodologia-agnostica` (origen de `SKILLS_SOLO_CLAUDE`)
> Fuente del estándar: https://agentskills.io/specification (`allowed-tools` separado por espacios y experimental; `compatibility` hasta 500 caracteres)

## 1. Contexto y motivación

La auditoría del 2026-12-01 dejó dos deudas en `skills/`: las 31 fuentes escriben `allowed-tools` con comas (el estándar abierto lo define separado por espacios) y cinco skills (`indexar-proyecto`, `compresion-tokens`, `cache-audit`, `effort-router`, `sdd-crear-agente`) no se instalan fuera de Claude Code porque invocan scripts de `guardian/` por una ruta que solo existía en esa herramienta (`node guardian/ast-indexer.js` no resuelve en un proyecto instalado, ni siquiera con Claude Code) o dependen del esfuerzo de Claude. Además, el adaptador de Claude Code se declara disponible solo si existe `.claude/settings.json`, aunque la integración instalada diga otra cosa.

## 2. Objetivo

Las fuentes de `skills/` cumplen el estándar abierto sin excepciones. Ninguna skill queda excluida por el anfitrión: lo que necesita un script lo invoca por la CLI neutral `fragua`, y lo que de verdad depende de Claude Code lo declara con `compatibility` y se instala igual. El adaptador de Claude Code decide por la integración instalada.

## 3. Decisiones

- **La puerta neutral a los scripts es la CLI `fragua`**, la misma que ya usan los comandos (`fragua run`, `fragua step`…): `fragua indice indexar|consultar` (índice AST, requiere `acorn`, que es dependencia del paquete y por eso no cabe en la copia autónoma del guardián, que solo necesita `node`) y `fragua memoria consultar` (índice de memoria de agentes). Ejecutan los mismos scripts del paquete, con el directorio de trabajo del proyecto.
- **`effort-router` se instala en todas las herramientas con `compatibility: Diseñada para Claude Code…`**: su valor es recomendar esfuerzo y nivel; fuera de Claude Code sirve como guía y la skill lo dice.
- **`sdd-crear-agente` pasa al formato neutral de agentes** (`nivel`, `herramientas`, `solo_lectura`), deja de registrar el agente en `plugin.json` (el manifiesto lee `anfitriones/claude/agents/*.md`, generado) y ejecuta `node scripts/generar-anfitriones.mjs`. Declara por `compatibility` que edita `agents/` del paquete (se usa dentro de su repositorio).
- **`SKILLS_SOLO_CLAUDE` queda vacía** (se conserva la constante exportada, congelada y vacía, por los módulos que la importan; la lista que no se instala fuera de Claude Code deja de existir).
- **El adaptador de Claude Code**: variables de entorno de Claude Code (como hasta ahora) → disponible; si no, la integración que `fragua init` guardó en `.sdd/sdd.config.yaml` (`instalacion.integracion`) decide (`claude` sí, cualquier otra no); sin esa sección, el comportamiento anterior (`.claude/settings.json`).

## 4. Requisitos y criterios de aceptación

### Requisito 001: fuentes conformes

- **CA-001-01** Ninguna `skills/*/SKILL.md` lleva comas en `allowed-tools`; todas superan `validarSkill(nombre, texto, { estricto: true })` (solo campos del estándar, `metadata` de texto, `compatibility` ≤ 500).
- **CA-001-02** Las skills generadas de los comandos siguen al día (`node scripts/generar-skills.mjs --verificar`).

### Requisito 002: ninguna skill excluida por el anfitrión

- **CA-002-01** `SKILLS_SOLO_CLAUDE` está vacía y `fragua init --integracion cursor` instala también `indexar-proyecto`, `compresion-tokens`, `cache-audit`, `effort-router` y `sdd-crear-agente`.
- **CA-002-02** Ninguna de las cinco menciona `node guardian/`, `claude-hooks/` ni `.claude/hooks/`; los scripts se invocan como `fragua indice …` o `fragua memoria consultar …`.
- **CA-002-03** `effort-router` declara `compatibility` con «Claude Code»; la nota de anfitrión ya no dice que hay skills que no se instalan.
- **CA-002-04** `sdd.crear-agente` genera la cabecera neutral (`nivel`, `herramientas`, `solo_lectura`), no pide editar `plugin.json` y manda regenerar con `scripts/generar-anfitriones.mjs`.

### Requisito 003: puerta neutral a los scripts

- **CA-003-01** `fragua indice indexar` escribe `.sdd/arquitectura/ast-index.jsonl` en el proyecto actual y `fragua indice consultar --stats` lo lee.
- **CA-003-02** `fragua memoria consultar --agente <x>` lee `.sdd/memoria/indice.jsonl` del proyecto actual.
- **CA-003-03** Un subcomando desconocido sale con 1 y dice el uso; `fragua memoria registrar` sigue como estaba.

### Requisito 004: adaptador por integración instalada

- **CA-004-01** Con `instalacion.integracion: "claude"` en `.sdd/sdd.config.yaml`, `disponible()` es verdadero aunque no exista `.claude/settings.json`.
- **CA-004-02** Con otra integración (p. ej. `cursor`), es falso aunque exista `.claude/settings.json`, salvo que el proceso corra dentro de Claude Code (`CLAUDE_AGENT_NAME` o `CLAUDE_SESSION_ID`).
- **CA-004-03** Sin sección `instalacion`, se conserva el comportamiento anterior.

### Requisito 005: documentación

- **CA-005-01** `docs/ANFITRIONES.md`, `docs/limitations.md`, `docs/ESTADO-ACTUAL.md`, la nota de anfitrión y el CHANGELOG dejan de decir que cinco skills son solo de Claude Code.

## 5. Fuera de alcance

Copiar `ast-indexer.js` a la copia autónoma (necesita `acorn`); probar las skills en una herramienta real; el contrato v2 del guardián (B1).
