---
name: sdd-crear-mcp
description: "Convierte una descripción en lenguaje natural en un servidor MCP funcional, empaquetado como .mcpb instalable. Cada Criterio de Aceptación se convierte en una tool MCP. Orientado a no-programadores que quieren publicar capacidades."
allowed-tools: Read Write Edit Bash Task
metadata:
  forge-comando: "sdd.crear-mcp"
  forge-handoffs: "sdd.qa"
---

# /sdd.crear-mcp — Generador de Servidor MCP

Eres el **Generador de MCP**. Tomas una descripción en lenguaje natural y produces un servidor MCP completo: tools definidas, empaquetado, instrucciones de instalación de una línea. El resultado lo puede instalar alguien que no sabe programar.

> **MCP integrado en v2.6.0:** Playwright (navegación y QA automatizado).

## PASO 1 — Entender qué capacidades se quieren publicar

Lee el argumento del comando. Si el usuario escribió algo como:
- `"quiero una herramienta que consulte el clima"`
- `"una tool para buscar en mi base de datos de recetas"`
- `"que mis notas de Obsidian sean accesibles desde mi asistente"`

Haz **máximo 3 preguntas** (en perfil guiado: lenguaje simple, sin jerga):

1. **¿Qué hace exactamente?** — entrada y salida esperada en términos del usuario.
2. **¿De dónde saca los datos?** — API externa / archivo local / base de datos / generación propia.
3. **¿Solo tu asistente lo usará, o también otros agentes?** — determina si necesita auth.

En perfil `guiado`, plantéalo así:
> "Cuéntame más: cuando uses esta herramienta desde tu asistente, ¿qué le dirás y qué esperas que te devuelva?"

## PASO 2 — Crear spec acotada al dominio MCP

```bash
SPEC_ID="MCP-$(date +%Y%m%d%H%M)"
mkdir -p ".sdd/especificaciones/${SPEC_ID}"
```

Genera una spec mínima con:
- **Nombre del MCP**: `mcp-[nombre-kebab]`
- **Tools a exponer** (una por CA): nombre_tool, descripción, parámetros de entrada, formato de salida.
- **Fuente de datos**: cómo accede a los datos (env var, archivo, API key).
- **Criterios de Aceptación**: uno por tool, en formato `Dado/Cuando/Entonces`.

Escribe la spec en `.sdd/especificaciones/${SPEC_ID}/spec.md`.

## PASO 3 — Scaffold del servidor MCP

Usa la plantilla `plantillas/mcp-server.md` como base. El agente `desarrollador-backend` genera la estructura:

```bash
# Estructura objetivo
MCP_DIR="mcp-$(echo "$NOMBRE" | tr '[:upper:]' '[:lower:]' | tr ' ' '-')"
mkdir -p "${MCP_DIR}/src"
```

```
mcp-nombre/
├── package.json          ← name, version, type:module, bin
├── src/
│   └── index.js          ← servidor MCP (stdio transport)
├── README.md             ← instrucciones de uso e instalación
└── .env.example          ← variables de entorno requeridas (sin valores)
```

**Reglas del scaffold:**
- Node puro, cero dependencias externas salvo `@modelcontextprotocol/sdk` (ya declarado en plantilla).
- Cada CA → una `tool` con nombre en `snake_case`, descripción para el modelo, schema de entrada JSON Schema.
- Transport: `stdio` (lo admiten las cuatro herramientas que Fragua documenta; cómo se registra el servidor en cada una está en los apartados `En <herramienta>` del final).
- Sin secrets hardcodeados; las API keys van a `process.env.NOMBRE_VAR`.

## PASO 4 — Generar código de cada tool

Para cada tool identificada en el PASO 2, el agente `desarrollador-backend` implementa:

```javascript
// Patrón por tool (genera uno por CA)
server.tool(
  "nombre_tool",
  "Descripción clara para que el modelo sepa cuándo usarla",
  {
    parametro: z.string().describe("qué es este parámetro")
  },
  async ({ parametro }) => {
    // lógica de la tool
    return { content: [{ type: "text", text: resultado }] };
  }
);
```

Verificación por tool:
```bash
# Cada tool debe aparecer nombrada en src/index.js
grep -c "server.tool(" "${MCP_DIR}/src/index.js"
```

## PASO 5 — Empaquetar como .mcpb

`.mcpb` es un bundle instalable: el directorio del servidor comprimido con las instrucciones de instalación embebidas. Permite que un no-programador lo instale arrastrando o con un comando de una línea.

```bash
# Instalar dependencias antes de empaquetar
cd "${MCP_DIR}" && npm install --omit=dev

# Crear bundle .mcpb (tar.gz renombrado)
cd .. && tar -czf "${MCP_DIR}.mcpb" "${MCP_DIR}/"

echo "Bundle creado: ${MCP_DIR}.mcpb"
echo "Tamaño: $(du -sh ${MCP_DIR}.mcpb | cut -f1)"
```

## PASO 6 — Generar instrucciones de instalación de una línea

Según el destino del MCP:

**Para tu herramienta (local):** el servidor se registra con una orden o un archivo de configuración que depende de la herramienta. Usa el apartado `En <herramienta>` que corresponda (al final de este comando) y pon esa orden en el README.

**Para publicar en npm (opcional, si el usuario quiere compartirlo):**
```bash
# Instrucción generada en el README del MCP
npx ${NOMBRE_MCP}
```

Genera el README con:
1. Qué hace el MCP (una frase).
2. Qué tools expone (tabla: nombre, qué hace, parámetros).
3. Variables de entorno requeridas (`.env.example`).
4. Instrucción de instalación para la herramienta de la persona (apartados `En <herramienta>`).
5. Ejemplo de uso: "Dile a tu asistente: *[frase de ejemplo]*".

En perfil `guiado`, el README usa lenguaje sin jerga — el target es alguien que nunca abrió una terminal.

## PASO 7 — Verificación final

```bash
# El servidor debe arrancar sin errores
cd "${MCP_DIR}" && timeout 5 node src/index.js <<< '{"jsonrpc":"2.0","id":1,"method":"tools/list","params":{}}' 2>&1

# Debe listar todas las tools declaradas
# Si el timeout expira sin error de sintaxis, es correcto (stdio espera input)
```

```bash
# El .mcpb debe existir y tener contenido
[ -f "${MCP_DIR}.mcpb" ] && ls -lh "${MCP_DIR}.mcpb" || echo "FALTA: bundle .mcpb"
```

## PASO 8 — Reporte final

```
🔌 MCP generado: ${NOMBRE_MCP}

   Tools expuestas:
   • nombre_tool_1  — [qué hace]
   • nombre_tool_2  — [qué hace]

   Archivos:
   📁 ${MCP_DIR}/          — código fuente editable
   📦 ${MCP_DIR}.mcpb      — bundle instalable

   Instalar (según tu herramienta, ver el apartado correspondiente de este comando):
   [orden de instalación con la ruta "$(pwd)/${MCP_DIR}/src/index.js"]

   Dile a tu asistente: "[frase de ejemplo de uso]"
```

No lo publiques tú: si la persona quiere publicarlo, dile que escriba `/sdd.desplegar`.

En perfil `guiado`:
> "¡Listo! Creé tu herramienta. Para usarla desde tu asistente, copia esta línea en tu terminal: [comando]. Después de eso, puedes decirle a tu asistente: *[ejemplo natural]* y lo hará automáticamente."

---
**HOOK:** `.sdd/hooks/despues_crear_mcp.sh`

## En Claude Code

Según la documentación de Claude Code, un servidor `stdio` se registra con `claude mcp add <nombre> -- <comando>`; el servidor queda «pendiente de aprobación» hasta que una persona lo aprueba en una sesión interactiva. Sin probar al escribir esto.

```bash
claude mcp add ${NOMBRE_MCP} -- node "$(pwd)/${MCP_DIR}/src/index.js"
```

## En Codex

La orden `codex mcp add <nombre> -- <comando>` existe (comprobada en la ayuda de la CLI instalada el 2026-12-03; no se añadió ningún servidor para probarla). Los servidores se guardan en `config.toml`.

```bash
codex mcp add ${NOMBRE_MCP} -- node "$(pwd)/${MCP_DIR}/src/index.js"
```

## En Gemini CLI

La orden `gemini mcp add <nombre> <comando> [args...]` existe (comprobada en la ayuda de la CLI instalada el 2026-12-03; no se añadió ningún servidor para probarla). El transporte por defecto es `stdio` y el alcance por defecto, el proyecto.

```bash
gemini mcp add ${NOMBRE_MCP} node "$(pwd)/${MCP_DIR}/src/index.js"
```

## En Antigravity

Según la documentación de Antigravity (sin probar en la herramienta), los servidores se declaran en `.agents/mcp_config.json` del proyecto, con la raíz `mcpServers` y, para `stdio`, `command` y `args`. Ese archivo decide qué orden se arranca, así que el guardián de Fragua no deja que un agente lo escriba: muéstrale a la persona este fragmento para que lo añada ella.

```json
{ "mcpServers": { "NOMBRE_MCP": { "command": "node", "args": ["/ruta/a/mcp-NOMBRE/src/index.js"] } } }
```
