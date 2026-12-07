---
spec_id: [SPEC_ID]
fecha_verificacion: [FECHA]
veredicto: [APROBADA | APROBADA_CON_OBSERVACIONES | RECHAZADA]
---

# Verificación Final: [SPEC_ID]

> Plantilla del informe que `/sdd.verificar` escribe en `.sdd/especificaciones/[SPEC_ID]/verificacion.md`.
> El veredicto admite solo tres valores: `APROBADA`, `APROBADA_CON_OBSERVACIONES` o `RECHAZADA`.

## Veredicto: **[VEREDICTO]**

[Resumen ejecutivo]

## Cumplimiento de Criterios de Aceptación

| CA | Descripción | Implementado | Testeado | Archivo(s) | Test(s) |
|----|-------------|--------------|----------|-----------|---------|
| CA-001-01 | [texto] | [✅/⚠️/❌] | [✅/❌] | [ruta:línea] | [ruta:línea] |

## Cumplimiento de Requisitos Funcionales

| RF | Cumple | Notas |
|----|--------|-------|
| RF-001 | [✅/⚠️/❌] | [nota] |

## Cumplimiento de Requisitos No Funcionales

| RNF | Métrica | Esperado | Medido | Cumple |
|-----|---------|---------|--------|--------|
| [nombre] | [métrica] | [valor] | [valor] | [✅/❌] |

## Exclusiones Respetadas

| Exclusión | Respetada |
|-----------|-----------|
| [exclusión] | [✅/❌] |

## Cumplimiento de Constitución

| Principio | Cumple |
|-----------|--------|
| [principio] | [✅/⚠️/❌] |

## Suite de Tests

- Framework: [detectado]
- Tests totales: [N]
- Pasados: [N]
- Fallidos: [N]
- Cobertura: [%]
- Umbral mínimo (constitución): [%]
- **Cumple**: [✅/❌]

## Hallazgos

### 🔴 Críticos (bloquean entrega)
[Lista]

### 🟡 Importantes (corregir antes de release)
[Lista]

### 🟢 Menores (mejoras futuras)
[Lista]

## Recomendaciones

[Lista accionable]

## Sugerencia de siguiente acción

[Comando o acción manual]
