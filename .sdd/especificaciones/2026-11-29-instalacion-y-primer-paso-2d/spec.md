---
id: 2026-11-29-instalacion-y-primer-paso-2d
titulo: "Doctor sin ruido en una instalación limpia y sin falsas alarmas fuera de Claude"
tamano: pequeño
estado: borrador
creada: 2026-11-29
autor: humano
etiquetas: [doctor, instalacion, fase-2d]
---

# Especificación: Doctor útil en la instalación limpia (Fase 2D)

> **Estado: borrador, sin aprobar.** La aprobación es del dueño del proyecto; ningún agente la marca. Plan: el plan MVP del dueño (fuera del repositorio), Fase 2, subtrabajo 2D. Contexto: `docs/analisis/INFORME-GENERAL-2026-11-28.md`, sección 3.4 (fallos 5 y 6).

## 1. Contexto

`fragua doctor` avisa con ⚠ de cosas que no son problemas (MCP opcionales, `CLAUDE_AGENT_NAME` fuera de un hook, el contrato de hooks que no viaja en el paquete publicado) y, con una integración que no es Claude, exige `.claude/commands`, `.claude/settings.json` y `.claude/hooks/*`. El aviso final mezcla ruido y problemas reales.

## 2. Criterios de aceptación

- **CA-D01** Los MCP opcionales (Vercel, GitHub, Figma) ausentes salen como información, sin ⚠ y sin duplicar el símbolo en el texto.
- **CA-D02** `CLAUDE_AGENT_NAME` ausente sale como información («normal fuera de un hook»).
- **CA-D03** La comprobación de `tests/hooks-contract.test.js` nunca produce ⚠: si el archivo no existe (paquete publicado) se informa como omitida.
- **CA-D04** Con una integración que no es Claude, `doctor` no menciona `.claude/commands`, no exige `.claude/settings.json` ni `.claude/hooks/*` y no dice que el guardián de Claude no funciona.
- **CA-D05** Una instalación limpia de Claude (con clave y Docker disponibles) termina sin líneas ⚠ de ruido y con «Diagnóstico OK»; el recuento cuenta solo lo accionable.
- **CA-D06** Lo accionable sigue siéndolo: Docker apagado, clave ausente, guardián roto o sin registrar en una instalación de Claude, falta de settings en Claude.
- **CA-D07** Con una integración con hook (codex, cursor, copilot, gemini, windsurf, opencode) `doctor` informa de que su guardián depende de que `fragua` esté en el PATH, también sin hooks registrados aún.

## 3. Fuera de alcance

`claude-hooks/pre-tool-guard.js`, `shared/entorno.js`, el instalador y los comandos.
