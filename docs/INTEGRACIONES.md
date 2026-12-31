# Integraciones de FORGE con MCPs y servicios externos

> Tipo: Referencia · Última revisión: 2026-12-30 (agentes de diseño, skills y `SERVICIOS_MCP`, contra la 5.0.0-beta.4); el resto, 2026-12-06 (sobre el commit 9a20e846)

> Estado: contrastado el 2026-12-06 con `skills/` (`deploy-vercel`, `vercel-deploy`, `github-connect`, `share-progress`), `commands/forge.md`, `cli/comandos/doctor.js`, `core/mcp/`, `core/integraciones/` y `.mcp.json`. Antes de esta revisión el documento no llevaba fecha y varias frases no coincidían con el código; lo que sigue sin comprobarse en una herramienta real se marca «no verificado». Ninguna de estas integraciones se ha probado de extremo a extremo con un modelo ([ESTADO-ACTUAL.md](ESTADO-ACTUAL.md)).

Fragua se apoya en servicios externos de dos maneras distintas, y conviene no mezclarlas:

- **Skills que usan un servicio con tu credencial** (Vercel, GitHub): un guion `bash` en la carpeta de la skill, con la credencial en el entorno (`VERCEL_TOKEN`, `GITHUB_TOKEN`). Es lo que hacen `vercel-deploy` y `github-connect`.
- **Servidores MCP de terceros** declarados en tu herramienta (Vercel, GitHub, Figma): Fragua no los instala ni los llama por su cuenta; `fragua doctor` solo mira si están declarados (`SERVICIOS_MCP` en `cli/comandos/doctor.js`) y dice qué skill los aprovecha. Que tu herramienta los use durante una skill **no está verificado**.

Aparte existe el **servidor MCP propio de Fragua** (`fragua mcp`, `core/mcp/`), que declara el plugin en `.mcp.json` con el perfil `verificacion` (solo la herramienta `verificar`). Los perfiles que existen son `completo`, `verificacion` y `guardian` (`core/mcp/perfiles.js`). Y las integraciones que Fragua hace **por su cuenta** con GitHub, GitLab y Jira (`fragua integraciones`, `core/integraciones/`) están en [integraciones-externas.md](integraciones-externas.md).

## Estado de integraciones

| Integración | Estado | Skill asociada |
|---|---|---|
| Vercel | Existe la skill; despliegue **no probado contra Vercel real** (no verificado) | `skills/vercel-deploy/` (procedimiento); `skills/deploy-vercel/` es un alias retirado |
| GitHub (crear repositorio y subir) | Existe la skill; **no probada contra GitHub real** (no verificado) | `skills/github-connect/` |
| GitHub, GitLab y Jira (tickets y publicación con aprobación) | Implementado en código, apagado por defecto, probado solo con servidores simulados | `core/integraciones/`, [integraciones-externas.md](integraciones-externas.md) |
| Figma | Sin integración propia: ninguna skill, comando ni agente de Fragua lo usa. `fragua doctor` solo informa si hay un servidor Figma declarado. El servidor experimental del repositorio se retiró el 2026-12-04 | — |
| Compartir progreso | Existe la skill (genera un resumen Markdown desde `.sdd/estado.json`, no usa ningún servicio externo) | `skills/share-progress/` |
| Slack, Linear, Stripe | Sin integración en el código (el «roadmap» que decía este documento: no verificado) | — |

---

## Vercel

### Requisito

El procedimiento (`skills/vercel-deploy/SKILL.md`) despliega por **Bash** con la CLI de Vercel y una variable `VERCEL_TOKEN` en el entorno, más git y red. `skills/deploy-vercel/SKILL.md` es un alias retirado que remite a ese procedimiento y se conserva hasta la próxima versión mayor. Las dos solo vienen con la ruta técnica (`fragua update --ruta tecnico`). El envío por MCP no está verificado. Cómo se instala o autentica un MCP de Vercel en tu herramienta: no verificado aquí; consulta su documentación.

### Uso desde FORGE

```
/sdd.desplegar vercel     → la escribes tú; el asistente no la lanza por su cuenta
/forge.desplegar vercel   → te dice que escribas la anterior
/forge deploy             → lo mismo
```

Son alias de skill que reconoce tu asistente, **no órdenes de la CLI de Fragua** (`commands/forge.md`). El alias `/sdd.desplegar vercel` figura en el metadato de la skill; `/sdd.desplegar` remite a la skill para Vercel y dice que, para otro destino, aquí todavía no se puede publicar (`commands/forge.md`). `fragua doctor` informa si hay un servidor MCP de Vercel declarado, pero no lo instala ni sugiere cómo; no hace falta para el ciclo.

### Qué hace (`skills/vercel-deploy/SKILL.md`)

- Pide confirmación expresa antes de publicar y comprueba antes: `VERCEL_TOKEN`, sin cambios sin confirmar, sin secretos evidentes en `src/` y pruebas en verde (un sitio estático, con `fragua comprobar-sitio`).
- Genera `vercel.json` si no existe, según el framework detectado en `package.json` (nextjs, react, vue o astro; con otro, publica sin crearlo).
- Construye y despliega, comprueba la salud con reintentos y hace rollback si falla.
- Añade una línea a `.sdd/despliegues.jsonl`. No escribe en `.sdd/estado.json` ni lee `.sdd/ir.json`.

### Referencia de skill

Ver `skills/vercel-deploy/SKILL.md` para el flujo completo y el manejo de errores.

---

## GitHub

### Requisito

La skill `github-connect` no usa un MCP: necesita `bash`, `git` (con `user.name` y `user.email`), la CLI `gh`, un `GITHUB_TOKEN` en el entorno y red (`skills/github-connect/SKILL.md`).

### Uso desde FORGE

No hay comandos `/sdd.github.*`. `github-connect` crea el repositorio (privado salvo que la persona pida otra cosa) y sube el proyecto solo tras una vista previa y una confirmación expresa con huella; anota la conexión en `.sdd/github.yaml`. No usa la cola de aprobación de las integraciones. Para traer tickets y publicar resultados con una aprobación aparte (quién la puede dar, en integraciones-externas.md) y el mínimo privilegio, usa `fragua integraciones` (ver [integraciones-externas.md](integraciones-externas.md)).

### Con un MCP de GitHub de tu herramienta (no es un comando de Fragua)

Si tu herramienta tiene un MCP de GitHub, puedes pedirle cosas en la conversación («crea un PR con lo que hicimos»). Fragua no define ese flujo y qué hace cada herramienta con él: no verificado. Lo que decía antes este documento (leer el plan de tareas para el PR, asociar tareas con commits, crear un issue si falla una verificación) no tiene ningún respaldo en el código y se retiró.

---

## Figma

### Requisito

Ninguno por parte de Fragua: no hay skill, comando ni agente que dependa de Figma. Si tu herramienta tiene un MCP de Figma, es cosa de la herramienta.

### Uso desde FORGE

No hay comandos `/forge.diseño` ni `/sdd.diseño figma`, y el agente `disenador-visual` que mencionaba este documento no existe (los agentes de diseño del repositorio son `director-de-arte`, `disenador-de-producto`, `redactor-de-interfaz` y `critico-visual`). `fragua doctor` se limita a decir si hay un servidor Figma declarado. Qué puede extraer una herramienta de un archivo Figma por MCP (paleta, tipografía, componentes): no verificado.

---

## Cómo conectar un nuevo MCP

### Paso 1 — Crear el skill

```
skills/<nombre>/
└ SKILL.md
```

El skill describe:
- Qué MCP requiere y cómo verificar que está instalado
- Cuándo se activa (condiciones de pipeline_step o comando del usuario)
- El flujo paso a paso usando las herramientas del MCP
- Cómo integra el resultado con `.sdd/estado.json`

### Paso 2 — Registrar el alias en forge.md

Añadir a la tabla de routing en `commands/forge.md`:

```markdown
| "despliega en <servicio>" | skill `<nombre>` |
```

### Paso 3 — Actualizar fragua doctor

Añadir el servicio a la lista `SERVICIOS_MCP` de `cli/comandos/doctor.js` (nombre del servicio y skill que lo aprovecha, o `null`):

```javascript
const SERVICIOS_MCP = Object.freeze([["Vercel", "vercel-deploy"], ["GitHub", null], ["Figma", null], ["MiServicio", "mi-skill"]]);
```

`comprobarMcpOpcionales` busca ese nombre entre los servidores declarados en el archivo MCP de cada herramienta instalada; que falte se cuenta como información, no como aviso.

### Paso 4 — Tests

Una prueba propia (por ejemplo en `tests/`) que compruebe que `skills/<nombre>/SKILL.md` existe y que su cabecera cumple las pruebas de catálogo. Los archivos de pruebas actuales son `tests/<módulo>.test.js`; `tests/integration.test.js` es una prueba de instalación y no la de las skills de integración.

---

## Principios para integraciones

1. **Siempre opcional** — FORGE funciona sin ningún MCP. Las integraciones añaden capacidades, no las quitan.
2. **Graceful degradation** — Si el MCP no está, FORGE da instrucciones manuales equivalentes.
3. **Sin credenciales en los archivos del proyecto** — Los servidores MCP gestionan su autenticación; las skills `vercel-deploy` y `github-connect` leen la credencial del entorno (`VERCEL_TOKEN`, `GITHUB_TOKEN`); `github-connect` deja fuera del envío los archivos que parecen secretos y `vercel-deploy` se detiene si ve secretos evidentes en `src/`. La revisión de secretos es una lista corta de nombres y formatos, no una garantía.
4. **Estado en `.sdd/`** — Cada skill anota su resultado en su propio archivo (`.sdd/despliegues.jsonl`, `.sdd/github.yaml`), no en `estado.json`.
