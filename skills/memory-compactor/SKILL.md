---
name: memory-compactor
description: "Comprime los archivos de memoria de agentes cuando superan el tamaño configurado, dejando la entrada más reciente de cada archivo. Úsala cuando la memoria de un agente crezca y consuma demasiado contexto."
compatibility: "El disparo automático lo hace el hook agent-memory.js del guardián de Fragua; sin ese hook en tu herramienta, se ejecuta a mano."
allowed-tools: Read Write Bash
metadata:
  fragua-nivel: "economico"
---

# Skill: Memory Compactor

**Propósito:** reducir los archivos de memoria de agentes en formato Markdown (`.sdd/memoria/agente-*.md`) cuando crecen demasiado.

---

## Cuándo Usar

1. **Automático:** el hook `agent-memory.js` compacta tras escribir si el archivo pasa de `memoria.umbral_bytes` (en `.sdd/sdd.config.yaml`; por defecto 40 000 bytes). Sin ese hook en tu herramienta, no hay disparo automático.
2. **Manual:** `/sdd.optimizar memoria`.

---

## Qué Hace

- Deja **una entrada por archivo**, la más reciente (clave: `## AAAA-MM-DD — ruta`).
- Antes de escribir, copia el contenido anterior a `agente-<nombre>.original.md`. Esa copia **se sobrescribe en la siguiente compactación**: solo conserva la última versión previa.
- No resume ni reescribe el texto de las entradas.

Mensaje: `✨ [auto-compress] <agente>: <antes>KB → <después>KB (<porcentaje>%), backup en .original.md`

---

## Formato SQLite

Con `memoria.backend: sqlite` no se usa esta compactación: el hook actualiza la entrada del mismo archivo y día, y cuando un archivo pasa de 10 entradas conserva las 5 más recientes.

---

## Notas

- Idempotente: compactar dos veces seguidas deja el mismo contenido.
- Un fallo al compactar no interrumpe el trabajo.
