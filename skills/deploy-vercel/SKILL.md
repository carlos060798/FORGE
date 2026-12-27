---
name: deploy-vercel
description: "Alias retirado de vercel-deploy, que se conserva una versión. Úsala solo cuando una instrucción antigua la nombre; el procedimiento de despliegue y reversión está en vercel-deploy."
compatibility: "Depende de la skill vercel-deploy, que tiene el procedimiento y sus requisitos (Vercel y los demás destinos), y de la CLI fragua."
allowed-tools: Read
metadata:
  forge-retirada: "alias de vercel-deploy; se borra en la próxima versión mayor"
---

# deploy-vercel — alias retirado

Se retiró como skill propia: había dos de despliegue y queda una. Se conserva una versión para que no falle quien la tiene instalada o la nombra.

El procedimiento está en [`vercel-deploy`](../vercel-deploy/SKILL.md) y lo pone en marcha la persona: dile que escriba `/sdd.desplegar vercel` o que invoque ella esa skill. No lo sigas por tu cuenta desde aquí.

Mientras tanto valen las mismas reglas: **publicar o borrar exige confirmación explícita de la persona** (di qué se publica y dónde; un «sigue» genérico no basta) y se bloquea si `fragua comprobar-sitio` da un error automático o queda una casilla de revisión pendiente, salvo que la persona lo acepte de forma expresa. Antes de cambiar un sitio, `fragua comprobar-sitio --copia`.
