---
id: 2026-11-29-documentacion-veraz
titulo: "Documentación veraz: quitar las afirmaciones falsas o imprecisas y declarar los límites"
tamano: mediano
estado: borrador
creada: 2026-11-29
autor: humano
---

# Especificación: Documentación veraz

> **Estado: borrador, sin aprobar.** La aprobación es del dueño; ningún agente la marca. Origen: `docs/analisis/INFORME-GENERAL-2026-11-28.md` (reauditoría de la guía: 68 afirmaciones, 11,8 % falsas) y los barridos del guardián y de instalación; fase 4 del plan MVP. Esta entrega solo toca documentación y una prueba nueva; no cambia comportamiento del código.

## Por qué

La regla del proyecto es que ningún documento afirma una capacidad que el código no tiene y que lo no verificado se marca. Tras las fases 1 a 3 el guardián, la instalación y las pruebas cambiaron, y varias páginas siguen diciendo lo anterior («falla cerrado» sin matices, `init` «no sobrescribe», `npx forge`, un tope de gasto que no existe).

## Criterios de aceptación

### 4A — Seguridad

- **CA-V01** «Falla cerrado» se afirma solo ante un evento ilegible, módulos que no cargan (incluida una copia antigua de `shared/guardian-reglas.js`, que pide `fragua update`) y un evento sin `tool_name`. Aparece así en `README.md`, `docs/hooks.md`, `SECURITY.md`, `docs/GARANTIAS-Y-LIMITES.md` y `docs/SEGURIDAD-PARA-NOTECNICOS.md`.
- **CA-V02** Los límites abiertos del guardián figuran por escrito: `Glob` sin nombres sensibles, `WebSearch` y `mcp__*` sin evaluar; `cat .en*` (comodín de shell) pasa; `x=rm; $x`, `base64 -d | sh`, rutas construidas en un intérprete, `timeout`/`find -exec` (los cuatro `test.todo` de `tests/guardian-limites.test.js`); `CLAUDE.md` y `.mcp.json` escribibles; copias viejas de `shared/guardian-reglas.js` hasta `fragua update`.
- **CA-V03** Se declara que fuera de Claude Code los hooks dependen de que `fragua` esté en el `PATH`; que Gemini, Codex y Windsurf fallan abiertos; que Kiro, Zed y Goose no tienen guardián; que las reglas de agentes de solo lectura dependen de `CLAUDE_AGENT_NAME` (solo Claude Code lo define); y que sin Docker el código generado corre en el equipo.
- **CA-V04** `docs/hooks.md` describe lo que bloquea hoy el guardián (rutas críticas nuevas, resolución por `realpath`, lista blanca de solo lectura, `MAX_TEXTO`, lecturas sensibles, `WebFetch`) y que `fragua init` fusiona los hooks en un `settings.json` existente (código 3 si el guardián no queda registrado).
- **CA-V05** `docs/SEGURIDAD-PARA-NOTECNICOS.md` dice lo anterior sin jerga y sin prometer más de lo que hay.

### 4B — Primeros pasos

- **CA-V06** `docs/PRIMEROS-15-MINUTOS.md` y `docs/guia-desde-cero/03-*` no usan `presupuesto.tope_usd`: indican `FRAGUA_BUDGET_USD` o `resume --presupuesto-extra`, añaden la constitución, la clave persistente en Windows (`setx`) y recomiendan fijar un tope real en la consola del proveedor.
- **CA-V07** `docs/TROUBLESHOOTING.md` dice que sin clave la salida es 6.
- **CA-V08** Ningún documento vigente recomienda `npx forge` ni `npx fragua` (`servidor-mcp.md`, `referencia-cli.md`, `mcp-verificar.md`, `CONTRIBUTING.md`, `configuration.md`, `examples.md`, `api-http.md`, `ciclo-verificado.md`). Se admite nombrarlos solo para advertir de no usarlos.
- **CA-V09** `docs/QUE-PASA-SI-FALLA.md` no conserva restos de otro producto.

### 4C — Guía y DOFA

- **CA-V10** La guía y el DOFA corrigen: D2 integrado; D13 era de fixtures; doce motivos de pausa; cinco saltos; «un solo camino al éxito» es falso con `motor.mutacion: no`; los capítulos 3 y 5 avisan de lo de `init --help`.
- **CA-V11** Los diagramas que dicen algo falso se corrigen o se rotulan (cap. 1 D2, cap. 3 §3, cap. 4 §1.2, cap. 6 esc. 6; el mapa de posicionamiento del cap. 5 se retira o se rotula «opinión»). Mermaid no se renderiza (sería una dependencia nueva, ADR): se marca «no renderizado».

### Prueba

- **CA-V12** `tests/docs-sin-afirmaciones-retiradas.test.js` falla si un documento vigente contiene `npx forge`, `npx fragua`, `presupuesto.tope_usd`, `modo stub` o `C-07 abierto`. Excluye `docs/archivo/`, `docs/analisis/`, `docs/informes/`, `CHANGELOG.md`, `.sdd/` (histórico) y su propio archivo; las líneas que advierten de no usarlos (`No uses`, `nunca`) se admiten. Tiene su prueba de la prueba con fixtures.

## Fuera de alcance

Cambiar el comportamiento del guardián o del instalador; renderizar Mermaid; ampliar la lista blanca de solo lectura.

## Riesgos

La prueba CA-V12 queda en rojo hasta que 4A, 4B y 4C se fusionen, porque cada rama arregla archivos distintos. La documentación puede volver a quedarse atrás: la prueba solo cubre cinco patrones.
