---
id: 2026-11-29-instalacion-y-primer-paso-2b
titulo: "Instalación y primer paso, subtrabajo 2B: ayuda por subcomando y arreglos de la CLI"
tamano: pequeño
estado: borrador
creada: 2026-11-29
actualizada: 2026-11-29
autor: humano
constitucion_version: 1.1.0
etiquetas: [cli, ayuda, windows, plan-fase-2b]
---

# Especificación: Instalación y primer paso (2B, CLI)

> **Estado: borrador, sin aprobar.** Subtrabajo 2B de la Fase 2 del plan de cierre del informe general 2026-11-28. La aprobación es del dueño; ningún agente la marca.

## 1. Contexto

- `fragua init --help` hoy instala (161 archivos): `--help` solo se atiende sin subcomando.
- `fragua ui` importa el servidor con una ruta absoluta de Windows (`await import("C:\...")`), que Node rechaza.
- `config get` falla con claves anidadas si el YAML tiene saltos CRLF.
- La ayuda recomienda `npx forge mcp`, paquete ajeno.
- `fragua export` lee solo `spec_activa`, no `especificacion_activa`.

## 2. Criterios de aceptación

- **CA-I01** `fragua <init|update|verificar|ui> --help` (o `-h`) sale con 0, imprime «Uso», no crea `.claude` ni `.sdd` y no arranca ningún servidor. `run`, `resume` e `integraciones` conservan su gestión propia.
- **CA-I02** `fragua ui` importa el servidor con una URL `file://` (`pathToFileURL`), válida en Windows.
- **CA-I03** `yamlGet` devuelve lo mismo con YAML en LF y en CRLF, para claves de uno y dos niveles.
- **CA-I04** La ayuda no recomienda `npx forge`; la configuración MCP usa `fragua mcp`.
- **CA-I05** `fragua export` reconoce `spec_activa` y `especificacion_activa` (manda `spec_activa`).

## 3. Fuera de alcance

`instalar.js` y la plantilla de settings (2A), `commands/*.md` y esquemas (2C), `doctor.js` (2D).
