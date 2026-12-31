---
name: compact
description: "Retirada; es un alias de /sdd.comprimir. Usa /sdd.comprimir aplicar."
allowed-tools: Read Bash
metadata:
  forge-comando: "compact"
---

# /compact — Comprimir contexto

Orden **retirada**: es un alias de `/sdd.comprimir aplicar` que se conserva por compatibilidad (además, varios asistentes tienen su propio `/compact`). Dilo a la persona en una frase al ejecutarla.

Ejecuta la compresión completa del contexto actual:
- Resume artefactos SDD verbosos (spec, plan, tareas) en versiones compactas
- Deduplica la memoria de agentes
- Descarta contexto de herramientas ya cerradas

**Cuándo usarlo:** cuando el indicador de uso de contexto de tu herramienta supere el 60%, o si notas que las respuestas se vuelven más lentas o menos precisas.

---

Ejecuta ahora `/sdd.comprimir aplicar` y sigue sus instrucciones.
