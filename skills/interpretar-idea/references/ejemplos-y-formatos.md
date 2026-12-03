# Ejemplos y formatos de interpretar-idea

Detalle de la skill `interpretar-idea`: [volver a SKILL.md](../SKILL.md).

## Casos de prueba esperados

| Idea | Confidence esperado | requires_clarification |
|------|---------------------|----------------------|
| "App para dentistas que gestionen citas" | 0.82–0.88 | false |
| "Quiero algo para mis pedidos" | 0.55–0.65 | true |
| "Plataforma de e-commerce con pagos, inventario y envíos" | 0.80–0.88 | false |
| "No sé bien, algo para organizar cosas" | 0.40–0.55 | true |
| "API REST para un sistema de autenticación con JWT y refresh tokens" | 0.88–0.95 | false |

---

## Plantilla de `.sdd/ir-analysis.md`

```markdown
# IR Analysis — [product.name]

**Fecha**: [timestamp]
**Idea original**: [raw_input]

## Análisis libre (Fase A)

[Texto completo del análisis en prosa]

## IR generado (Fase B)

```json
[IR JSON completo]
```

## Validación

- confidence: [valor]
- requires_clarification: [true/false]
- errores de validación: [lista o "ninguno"]
```

---

## Cuadro con el IR legible (si `confidence ≥ 0.7`)

```
═══════════════════════════════════════════
🎯 TU IDEA INTERPRETADA
═══════════════════════════════════════════

Producto: [product.name]
Tipo:     [product.type en español: "aplicación web" / "app móvil" / etc.]
Para:     [target_users]

Qué hace: [value_proposition]

Features del MVP:
  ✦ [core[0]]
  ✦ [core[1]]
  ✦ [core[2]]
  [... hasta 5]

Para más adelante:
  · [nice_to_have[0] si existe]

Confianza: [██████████░░] [confidence*100]%

Asunciones que hice:
  → [assumption[0]]
  → [assumption[1] si existe]

[Si hay ambiguities:]
Preguntas resueltas:
  ✓ [ambiguity[0].issue] → [ambiguity[0].resolution]

═══════════════════════════════════════════
¿Es esto lo que querías?
  Escribe "sí" para continuar al diseño
  Escribe "no, cambia [qué]" para corregir
═══════════════════════════════════════════
```
