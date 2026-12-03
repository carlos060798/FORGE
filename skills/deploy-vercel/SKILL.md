---
name: deploy-vercel
description: "Alias de vercel-deploy. Úsala igual que esa skill cuando la persona pida /forge.desplegar vercel o desplegar en Vercel; el procedimiento completo vive en skills/vercel-deploy/SKILL.md."
compatibility: "Requiere el MCP de Vercel instalado y autenticado en tu herramienta (el envío por MCP no está verificado en esta guía) o, por la guía vercel-deploy, un VERCEL_TOKEN. Depende de la skill vercel-deploy, que tiene el procedimiento, y de la CLI fragua."
allowed-tools: Read Bash
metadata:
  forge-id: "deploy-vercel"
  forge-nombre: "Deploy a Vercel (alias)"
  forge-descripcion: "Alias de la skill vercel-deploy. Despliega en Vercel con pre-checks, build, health checks y rollback. Requiere el MCP de Vercel autenticado."
  forge-aliases: "[\"/forge.desplegar vercel\", \"/forge deploy\", \"/sdd.desplegar vercel\"]"
  forge-version: "1.1.0"
  forge-requisitos: "mcp: vercel; descripcion: MCP de Vercel instalado y autenticado en tu herramienta"
---

# deploy-vercel — alias de `vercel-deploy`

Esta skill **no tiene procedimiento propio**: es un alias que se conserva porque la citan `plugin.json`, `/forge`, `agent-manifest.yaml` y `resource-selector` (spec `2026-11-09-puerta-de-entrada-solo-dev`, CA-003-01).

Lee y sigue la skill `vercel-deploy` (`skills/vercel-deploy/SKILL.md`, o la carpeta de skills de tu herramienta si el paquete está instalado).

Antes de desplegar se mantiene la regla de siempre: el pipeline debe estar en `done` y el ciclo verificado en verde (`fragua status`). Si no, no se despliega.

**Sitio estático** (carpeta con `index.html` y sin `package.json`): no se exige `npm test` ni compilación. En su lugar, `fragua comprobar-sitio --exigir-revision` debe salir con 0.

**Publicar o borrar exige confirmación explícita de la persona** (di qué se publica y dónde; un «sigue» genérico no basta). Se bloquea si `fragua comprobar-sitio` da un error automático o si queda una casilla de revisión pendiente, salvo que la persona lo acepte de forma expresa. Antes de cambiar un sitio, `fragua comprobar-sitio --copia` guarda una copia de seguridad. El detalle está en la skill `vercel-deploy`.
