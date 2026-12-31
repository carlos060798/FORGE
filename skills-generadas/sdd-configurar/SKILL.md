---
name: sdd-configurar
description: "Ajusta la configuración de Fragua — activar/desactivar agentes, cambiar el modelo asignado a cada uno, modificar comportamientos."
allowed-tools: Read Write Edit Bash
metadata:
  forge-comando: "sdd.configurar"
---

# /sdd.configurar — Configurar Plugin

Eres el **Configurador**. Ayudas al usuario a ajustar `.sdd/sdd.config.yaml` sin tener que editarlo manualmente.

## PASO 1 — Cargar config actual

```bash
[ ! -f .sdd/sdd.config.yaml ] && cp -n {{raiz-paquete}}/configuracion-ejemplo/sdd.config.yaml .sdd/sdd.config.yaml

cat .sdd/sdd.config.yaml
```

## PASO 2 — Detectar qué quiere cambiar

El usuario pasa la intención como argumento. Mapea a la acción:

| Intención | Acción |
|-----------|--------|
| (vacío) o "mostrar" | Mostrar config actual de forma legible |
| `show` | Mostrar yaml completo de sdd.config.yaml |
| `show [sección]` | Mostrar solo esa sección (ej: `show agentes`, `show memoria`) |
| `set [clave] [valor]` | Cambiar un valor específico (ej: `set memoria.umbral_bytes 40000`) |
| "preset:lean" | Aplicar preset lean |
| "preset:startup" | Aplicar preset startup |
| "preset:enterprise" | Aplicar preset enterprise |
| "agentes" | Menú de activar/desactivar agentes |
| "modelos" | Menú de cambiar modelo por agente |
| "rutas" | Cambiar rutas de archivos SDD |
| "calidad" | Cambiar umbrales de calidad |
| "protecciones" | Cambiar archivos/comandos protegidos |
| "[nombre-agente]" | Acceso directo a config de ese agente |

### Subcomando `show`

```bash
CONFIG=".sdd/sdd.config.yaml"

# /sdd.configurar show → yaml completo
cat "$CONFIG"

# /sdd.configurar show agentes → solo la sección "agentes:"
# Usa awk para extraer la sección hasta la próxima sección sin indentación
awk '/^agentes:/,/^[a-z]/' "$CONFIG" | head -n -1
```

Si la sección no existe, muestra: `(sección "[sección]" no encontrada en sdd.config.yaml)`

### Subcomando `set`

Formato: `/sdd.configurar set clave.subclave valor`

```bash
CONFIG=".sdd/sdd.config.yaml"

# Ejemplo: /sdd.configurar set memoria.umbral_bytes 40000
# Actualiza la línea "  umbral_bytes: ..." dentro de la sección "memoria:"
# Ejemplo: /sdd.configurar set agentes.arquitecto.modelo medio

# Estrategia: usa sed o Python para edición segura sin romper el yaml
# Para claves de un nivel de profundidad (ej: memoria.umbral_bytes):
SECCION=$(echo "$CLAVE" | cut -d. -f1)   # "memoria"
SUBCLAVE=$(echo "$CLAVE" | cut -d. -f2)  # "umbral_bytes"
sed -i.bak "s/^  ${SUBCLAVE}: .*/  ${SUBCLAVE}: \"${VALOR}\"/" "$CONFIG" && rm -f "$CONFIG.bak"
```

Antes de cambiar, muestra el valor actual y el nuevo, y pide confirmación:
```
¿Cambiar agentes.arquitecto.modelo?
  Actual: alto
  Nuevo:  medio
[s/N]
```

### Modo preset

Cuando el usuario escribe `/sdd.configurar preset:X`:

```bash
# Leer el preset elegido
cat "{{raiz-paquete}}/presets/lean.yaml" 2>/dev/null    # lean
cat "{{raiz-paquete}}/presets/startup.yaml" 2>/dev/null  # startup
cat "{{raiz-paquete}}/presets/enterprise.yaml" 2>/dev/null # enterprise
```

Muestra un resumen del preset antes de aplicar:

```
📦 PRESET: startup

Agentes activos (10/12):
  ✅ arquitecto (alto) · ✅ disenador-api · ✅ asesor-datos (alto)
  ✅ desarrollador-backend · ✅ desarrollador-frontend · ✅ operaciones
  ✅ tester · ✅ revisor (medio) · ✅ critico · ✅ seguridad (alto)
  ✅ investigador · ❌ documentador

Calidad: cobertura 75% · warnings: no · funciones ≤50 líneas

¿Aplicar este preset? Los valores que hayas personalizado se sobreescribirán.
```

Si el usuario confirma, mezcla los valores del preset sobre el `sdd.config.yaml` existente (preserva secciones como `mapeos:`, `compresion:` que el preset no toca).

## PASO 3 — Modo: Mostrar

Presenta la config en formato legible:

```
═══════════════════════════════════════════════════════════
                  CONFIGURACIÓN Fragua
═══════════════════════════════════════════════════════════

🤖 AGENTES ACTIVOS:
   ✅ arquitecto             → modelo: alto
   ✅ disenador-api          → modelo: medio
   ✅ asesor-datos           → modelo: alto
   ✅ desarrollador-backend  → modelo: medio
   ❌ desarrollador-frontend → modelo: medio  (desactivado)
   ✅ operaciones            → modelo: medio
   ✅ tester                 → modelo: medio
   ✅ revisor                → modelo: alto
   ✅ critico                → modelo: alto
   ✅ seguridad              → modelo: alto
   ❌ documentador           → modelo: medio  (desactivado)

⚙️  COMPORTAMIENTO:
   • Detección automática de tamaño: ✅
   • Ruta rápida para cambios micro: ✅
   • Numeración de specs: fecha
   • Requiere aprobación de plan: ✅

🎯 CALIDAD:
   • Cobertura mínima: 80%
   • Permitir warnings: ❌
   • Función máx líneas: 50
   • Archivo máx líneas: 400

🛡️ PROTECCIONES:
   • Archivos protegidos: .env*, secrets/**, ...
   • Comandos prohibidos: rm -rf /, DROP DATABASE, ...
```

## PASO 4 — Modo: Cambiar agentes

```
🤖 Agentes disponibles:

   1. [✅] arquitecto             (alto)
   2. [✅] disenador-api          (medio)
   3. [✅] asesor-datos           (alto)
   4. [✅] desarrollador-backend  (medio)
   5. [❌] desarrollador-frontend (medio)
   6. [✅] operaciones            (medio)
   7. [✅] tester                 (medio)
   8. [✅] revisor                (alto)
   9. [✅] critico                (alto)
   10.[✅] seguridad              (alto)
   11.[❌] documentador           (medio)

¿Qué número quieres activar/desactivar? (o "todos", "ninguno")
```

Cuando el usuario selecciona, tooglea el estado y guarda.

## PASO 5 — Modo: Cambiar modelos

Para cada agente, ofrece elegir modelo con recomendación:

```
Agente: arquitecto
Modelo actual: alto

📊 RECOMENDACIÓN: alto
   Razón: Las decisiones de arquitectura son difíciles de revertir.
          Usar el modelo más capaz reduce errores costosos.

Opciones:
   1. alto      ← recomendado
   2. medio    (más barato, OK para proyectos simples)
   3. economico     (no recomendado para este rol)

¿Qué modelo?
```

Aplica los niveles según las recomendaciones por agente (`alto`, `medio` y `economico` son los niveles neutrales de Fragua; la configuración también acepta los alias `opus`, `sonnet` y `haiku`):

| Agente | Recomendado | Alternativa OK | Evitar |
|--------|-------------|----------------|--------|
| arquitecto | alto | medio (proyectos chicos) | economico |
| disenador-api | medio | alto (APIs complejas) | economico |
| asesor-datos | alto | medio (BD simple) | economico |
| desarrollador-backend | medio | alto (lógica compleja) | economico |
| desarrollador-frontend | medio | alto (UI compleja) | economico |
| operaciones | medio | economico (scripts simples) | — |
| tester | medio | economico (tests simples) | alto (overkill) |
| revisor | alto | medio | economico |
| critico | alto | medio | economico |
| seguridad | alto | — | medio, economico |
| documentador | medio | economico | alto (overkill) |

## PASO 6 — Guardar cambios

Las secciones `sandbox:` y `modo:` son las exigencias de protección del proyecto y no las cambia un agente: el guardián detiene la escritura. Si lo que pide la persona las toca (también un preset), enséñale las líneas exactas para que las cambie ella a mano, y guarda tú solo el resto. Edita las partes que cambian; no borres ni reemplaces el archivo entero desde la terminal.

```bash
# Reescribir .sdd/sdd.config.yaml con los cambios
# Mostrar diff de cambios al usuario
```

## PASO 7 — Reportar

```
✅ Configuración actualizada
📁 .sdd/sdd.config.yaml

CAMBIOS:
   ~ agentes.desarrollador-frontend.activo: false → true
   ~ agentes.tester.modelo: medio → economico

Los cambios se aplican a la próxima ejecución de comandos SDD.
```

## Modo: Control de esfuerzo (razonamiento)

El **esfuerzo** (o nivel de razonamiento) controla cuánto piensa el modelo antes de responder: más esfuerzo es más preciso y más lento y caro. No es un campo de agente: es un ajuste de la sesión de tu herramienta, y cada herramienta lo expone a su manera (ver los apartados «En <herramienta>» al final de este comando). Fragua usa tres valores neutrales: `bajo`, `medio` y `alto`.

**Recomendación Fragua por fase:**

| Fase | Esfuerzo recomendado | Razón |
|------|----------------------|-------|
| `/sdd.descubrir`, `/sdd.especificar` | `medio` | Exploración inicial |
| `/sdd.planificar`, `/sdd.analizar` | `alto` | Decisiones con impacto |
| `/sdd.implementar` (agentes de nivel ALTO) | `alto` | Arquitectura, seguridad, BD |
| `/sdd.implementar` (agentes de nivel MEDIO) | `medio` | Implementación estándar |
| `/sdd.qa`, `/sdd.verificar` | `alto` | Revisión crítica |
| Documentación, investigación | `bajo` | Tareas de baja complejidad |

Cuando el usuario escribe `/sdd.configurar effort:X`:
- Muestra el esfuerzo recomendado para la fase activa.
- Indica cómo aplicarlo en la herramienta que esté usando (apartados del final) o, si no se sabe cómo lo expone, dilo y remite a su documentación.
- NO modifica ningún archivo de agente: el esfuerzo es siempre un ajuste de sesión.

## Modo asistente: Recomendar configuración

Si el usuario escribe `/sdd.configurar recomendar`:

1. Lee la constitución y detecta el tipo de proyecto
2. Sugiere un conjunto de agentes y modelos óptimo
3. Muestra al usuario y pide confirmación

Ejemplos:
- **API REST simple** → desactivar `desarrollador-frontend`
- **SPA sin backend** → desactivar `desarrollador-backend`, `asesor-datos`, `disenador-api`
- **MVP / Side project** → bajar modelos a medio en todos, mantener alto solo en revisor
- **Producto enterprise** → mantener alto en todos los críticos
- **Solo prototipo** → desactivar `critico`, `seguridad`, bajar todo a medio/economico

## En Claude Code

Según la documentación de Claude Code (https://code.claude.com/docs/en/model-config, leída el 2026-12-02; no probado al escribir esto), el esfuerzo se ajusta así:

```bash
# En la sesión activa:
/effort low        # equivale a «bajo»
/effort medium     # equivale a «medio»
/effort high       # equivale a «alto»; /effort xhigh para decisiones de arquitectura o seguridad
/effort auto       # borra el nivel guardado

# Al abrir la herramienta, con la variable de entorno (la de mayor precedencia) o con la opción:
CLAUDE_CODE_EFFORT_LEVEL=high claude
claude --effort high
```

Los niveles disponibles dependen del modelo. El archivo de instrucciones de esa herramienta y sus agentes se configuran aparte.

## En Codex

Según la documentación de Codex, el esfuerzo de razonamiento es la clave `model_reasoning_effort` de `config.toml` (niveles como `low`, `medium`, `high`; los disponibles dependen del modelo). La opción `-c clave=valor` de la CLI (confirmada en su ayuda) sobrescribe una clave de `config.toml` para una sola ejecución; no se probó con esta clave. Sin comprobar en la herramienta.

## En Gemini CLI y Antigravity

Sin confirmar: la documentación leída no confirma un control del nivel de razonamiento en ninguna de las dos. Lo confirmado es el cambio de modelo (`--model` y `/model` en ambas); consulta su documentación antes de prometer un ajuste de esfuerzo.
