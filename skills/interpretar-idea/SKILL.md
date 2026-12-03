---
name: interpretar-idea
description: "Convierte una idea en texto libre en un IR (requisito interpretado) JSON validado, en dos fases: razonamiento libre y extracción del JSON; lee .sdd/descubrimiento.md si existe. Úsala cuando la persona cuente su idea y haya que pasarla a requisitos estructurados."
allowed-tools: Read Write
metadata:
  fragua-nivel: "alto"
---

# Skill: Interpretar Idea → IR

## Propósito

Tomar la idea del usuario (más el contexto de discovery si existe) y convertirla en un **IR JSON válido** que alimente el pipeline Fragua. Sin que el usuario tenga que pensar en estructura, campos, o intención.

---

## Contexto que debes leer primero

Antes de empezar, lee:

```bash
cat .sdd/descubrimiento.md 2>/dev/null || echo "SIN_DISCOVERY"
```

Si existe `descubrimiento.md`, úsalo como contexto adicional para enriquecer el IR.

---

## Flujo en 2 fases

### FASE A — Razonamiento libre (sin JSON)

Analiza la idea en prosa libre. **No generes JSON todavía.** Solo piensa:

```
Analizando: "[idea del usuario]"
Contexto de discovery: [resumen de descubrimiento.md si existe]

ANÁLISIS:
- Tipo de producto: [web app / mobile / api / cli / saas / other]
- Usuarios principales: [quién lo usa]
- Problema que resuelve: [qué dolor alivia]
- Features core (los más críticos para V1): [lista priorizada]
- Features secundarios (futuro): [lista]
- Restricciones evidentes: [técnicas, de negocio, de tiempo]
- Ambigüedades detectadas: [qué no está claro]
- Asunciones que haré: [cómo resuelvo las ambigüedades]
- Confianza estimada: [0.0–1.0] por qué
```

Sé honesto con la confianza. Una idea vaga tiene confidence 0.5–0.65. Una idea clara tiene 0.8–0.9. Nunca 1.0.

### FASE B — Extracción a IR JSON

Solo después del análisis, extrae el IR JSON:

```json
{
  "id": "ir-[slug-del-producto]-001",
  "created_at": "[ISO timestamp]",
  "raw_input": "[idea literal del usuario]",
  "confidence": [0.0–1.0],

  "product": {
    "name": "[Nombre descriptivo del producto]",
    "type": "[saas|mobile|web|api|cli|other]",
    "tagline": "[Una línea que describe el valor en <10 palabras]",
    "value_proposition": "[Por qué existe este producto, en 1 oración]",
    "target_users": "[Quién lo usa, en lenguaje natural]"
  },

  "features": {
    "core": [
      "[Feature 1 — lo más esencial del MVP]",
      "[Feature 2]",
      "[Feature 3]",
      "[Feature 4 si aplica]",
      "[Feature 5 si aplica — máximo 5]"
    ],
    "nice_to_have": [
      "[Feature futuro 1]",
      "[Feature futuro 2]"
    ]
  },

  "constraints": {
    "budget": "[bajo|medio|alto|ilimitado|null]",
    "timeline": "[ASAP|semanas|meses|flexible|null]",
    "team_size": "[1 persona|equipo pequeño|equipo grande|null]",
    "tech_preference": "[React|Python|Node|null — null si no mencionó]"
  },

  "assumptions": [
    "[Asunción 1 — lo que decidiste sin que el usuario lo dijera]",
    "[Asunción 2]"
  ],

  "ambiguities": [
    {
      "field": "[campo afectado]",
      "issue": "[qué no estaba claro]",
      "resolution": "[cómo lo resolviste]"
    }
  ],

  "requires_clarification": [true|false],
  "questions_for_user": [
    "[Pregunta 1 si confidence < 0.7 — máximo 1 pregunta]"
  ]
}
```

---

## Reglas de validación del IR

El IR es válido si:

- ✅ `product.type` es uno de: `saas`, `mobile`, `web`, `api`, `cli`, `other`
- ✅ `features.core` tiene **2–5 items** (no 0, no 6+)
- ✅ `confidence` está entre `0.0` y `1.0`
- ✅ `assumptions[]` es un array (puede estar vacío)
- ✅ `ambiguities[]` es un array (puede estar vacío)
- ✅ Si `confidence < 0.7` → `requires_clarification: true` y `questions_for_user` tiene **máximo 1 pregunta**

Si el IR no cumple alguna regla, corrígelo antes de guardarlo.

---

## Cuándo preguntar vs. asumir

**Asumir siempre** cuando:
- El usuario no mencionó tecnología → asumir `tech_preference: null`
- El usuario no mencionó presupuesto → asumir `budget: null`
- Es obvio por el contexto (ej: "app de citas para peluquería" → `type: web`)

**Preguntar solo cuando**:
- `confidence < 0.7` (la idea es genuinamente ambigua)
- Y solo **1 pregunta**, la más crítica para desambiguar

**Ejemplos de preguntas válidas**:
- "¿Es para tú negocio personal o para múltiples negocios?"
- "¿Los usuarios pagan por el servicio o es gratuito?"

**Ejemplos de preguntas inválidas** (nunca hacer):
- "¿Qué tecnología prefieres?" (técnico, no relevante para el IR)
- "¿Cuántas funcionalidades quieres?" (abierto, sin respuesta útil)
- "¿Tienes algún prototipo?" (fuera de scope)

---

## Output final

### Si `confidence ≥ 0.7`:

1. Muestra el IR en formato legible:

(El cuadro con el IR legible, con sus bloques y la pregunta de confirmación, está en [`references/ejemplos-y-formatos.md`](references/ejemplos-y-formatos.md).)

2. Guarda en `.sdd/ir.json` (solo tras confirmación del usuario)
3. Guarda el análisis de Fase A en `.sdd/ir-analysis.md`

### Si `confidence < 0.7`:

1. Muestra la pregunta de clarificación antes de continuar:

```
Antes de continuar, necesito una aclaración:

[questions_for_user[0]]
```

2. Espera la respuesta
3. Incorpora la respuesta al análisis
4. Re-genera el IR con la nueva información
5. Ahora confidence debería ser ≥ 0.7 → muestra el IR y pide confirmación

---

## Guardar archivos

### `.sdd/ir.json`
El IR JSON completo. Se guarda solo después de que el usuario confirme.

### `.sdd/ir-analysis.md`
El análisis de Fase A. Se guarda siempre (útil para auditoría).

Plantilla de `ir-analysis.md`: [`references/ejemplos-y-formatos.md`](references/ejemplos-y-formatos.md).

---

## Casos de prueba esperados

Los casos de ejemplo, con el confidence esperado de cada uno, están en [`references/ejemplos-y-formatos.md`](references/ejemplos-y-formatos.md).