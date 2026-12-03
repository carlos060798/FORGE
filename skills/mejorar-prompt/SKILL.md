---
name: mejorar-prompt
description: "Transforma un prompt vago en uno profesional con los 7 patrones de prompting para agentes de código (contexto, tarea, restricciones, formato, verificación…) y avisa si pide algo fuera de la spec activa. Úsala cuando la persona vaya a pedir algo sin saber cómo formularlo con precisión."
allowed-tools: Read Bash
metadata:
  fragua-nivel: "medio"
---

# Skill: Mejorar Prompt

## Propósito

Un prompt vago produce resultados impredecibles. El agente de código toma decisiones discrecionales
sobre alcance, enfoque y dependencias cuando las instrucciones son ambiguas. Esta skill
cierra esa brecha: toma la intención del usuario y la convierte en un prompt profesional
con los componentes necesarios para obtener resultados predecibles y dentro de la spec activa.

---

## Lo que lees primero

Antes de reescribir el prompt, lee el estado del proyecto:

```bash
# Fase y feature activa
cat .sdd/estado.json 2>/dev/null || echo "SIN_ESTADO"

# Spec activa (si existe estado)
SPEC_ID=$(cat .sdd/estado.json 2>/dev/null | grep -oE '"(spec_activa|especificacion_activa)": *"[^"]*"' | head -1 | cut -d'"' -f4)
[ -n "$SPEC_ID" ] && cat ".sdd/especificaciones/${SPEC_ID}/spec.md" 2>/dev/null | head -40
```

Si no existe `.sdd/estado.json`: continúa sin validación de scope. No inventes un estado.

---

## Los 7 patrones

Identifica cuál de estos patrones aplica al prompt del usuario antes de reescribirlo:

| # | Patrón | Cuándo aplica |
|---|--------|---------------|
| 1 | **Implementar feature** | "añade X", "crea Y", "implementa Z" |
| 2 | **Depurar problema** | "no funciona", "hay un error", "falla cuando" |
| 3 | **Refactorizar** | "reorganiza", "limpia", "extrae", "mejora la estructura" |
| 4 | **Explorar proyecto** | "explícame", "cómo funciona", "qué hace", "analiza" |
| 5 | **Escribir tests** | "testea", "añade pruebas", "cobertura" |
| 6 | **Documentar** | "documenta", "escribe el README", "añade JSDoc" |
| 7 | **Pedir justificación** | "por qué hiciste", "qué alternativas", "justifica" |

---

## Flujo de mejora

### PASO 1 — Clasifica el prompt

Lee el prompt del usuario. Identifica:
- El **patrón** de los 7 que mejor aplica
- La **intención concreta** (qué quiere lograr, no cómo lo dice)
- Las **entidades** mencionadas (qué módulos, archivos, funciones afecta)

### PASO 2 — Verifica el scope

Si existe `.sdd/estado.json`:
- Extrae la feature activa y la fase actual
- Compara con lo que el prompt pide

**Si el prompt está FUERA del scope:**
```
⚠️ Alerta de scope: "{lo que pide}" parece estar fuera de la spec activa ("{feature}").

Opciones antes de continuar:
1. Escribe /sdd.especificar para abrir una spec nueva
2. Confirma explícitamente que esto forma parte de la feature actual

No continuaré hasta recibir confirmación.
```
Detente aquí. No reescribas el prompt.

**Si el prompt está DENTRO del scope o no hay spec activa:** continúa al PASO 3.

### PASO 3 — Evalúa el prompt actual

Cuenta cuántos de los 5 componentes ya están presentes:

| Componente | ¿Presente? |
|---|---|
| Contexto (qué proyecto/stack/estado existe ya) | sí / no |
| Tarea (qué hay que hacer exactamente, acotado) | sí / no |
| Restricciones (qué no tocar, qué no instalar) | sí / no |
| Formato (cómo quiere el resultado) | sí / no |
| Verificación (cómo confirmar que funcionó) | sí / no |

Si el prompt tiene **≥ 4 componentes**: responde "Este prompt ya está bien estructurado
(X/5 componentes). Solo falta: [el que falta]." y detente.

### PASO 4 — Construye la versión profesional

Para los componentes faltantes, infiere el contenido a partir de:
- El estado del proyecto (`.sdd/estado.json`, `package.json`, estructura de carpetas)
- Las convenciones del proyecto (naming, testing framework, estructura de módulos)
- El patrón detectado en PASO 1

Aplica el esquema del patrón correspondiente:

Los siete esquemas, uno por patrón (implementar, depurar, refactorizar, explorar, escribir pruebas, documentar y pedir justificación), están en [`references/esquemas-por-patron.md`](references/esquemas-por-patron.md).

### PASO 5 — Presenta el resultado

Muestra la respuesta completa con esta estructura:

```
## Prompt original
[lo que escribió el usuario, sin cambios]

## Patrón detectado
[nombre del patrón] — [una frase de por qué aplica este patrón]

## Prompt profesional

[versión mejorada completa, lista para copiar y pegar]

## Por qué funciona
- **Contexto:** [qué se añadió y por qué]
- **Tarea:** [cómo se acotó y por qué]
- **Restricciones:** [qué se protegió y por qué]
- **Verificación:** [cómo cierra el ciclo]
```

---

## Notas

**Prompt ya profesional:** Si el usuario envía un prompt con ≥4 componentes, confírmalo
y ofrece solo el componente que falta, sin reescribir lo demás.

**Prompt ambiguo:** Si la intención no está clara (ej. "arregla el código"), pregunta
una sola cosa antes de continuar: "¿Qué parte específica no funciona como esperabas?"

**Sin proyecto SDD:** Si no existe `.sdd/`, omite la validación de scope y el componente
de restricciones relacionado con la spec. Aún aplica los 4 componentes restantes.

**Cadena de patrones:** Cuando la tarea implica varias etapas, sugiere la cadena natural:
Explorar → Implementar → Tests → Justificar → Documentar. Un prompt por etapa.
