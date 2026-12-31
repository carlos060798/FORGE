---
spec_id: [SPEC_ID]
total_tareas: 0
estado: pendiente
generado: [FECHA]
---

# Tareas: [TITULO_SPEC]

## Progreso

```
[░░░░░░░░░░░░░░░░░░░░] 0% (0/[N])
```

| Total | Pendientes | En progreso | Completadas | Bloqueadas |
|-------|------------|-------------|-------------|------------|
| [N]   | [N]        | 0           | 0           | 0          |

## Leyenda de estados
- ⬜ pendiente
- 🔧 en_progreso
- ✅ completada
- ❌ bloqueada
- ⏭️ omitida

---

<!-- Datos de cada tarea. Escríbelos también en su entrada de .estado-tareas.json, que es lo que lee el motor:
     `archivos` (rutas o globs relativos, sin «(CREAR)»), `seccion_plan` (el título de la sección de plan.md, tal cual),
     `provee` y `consume` (nombres iguales en las dos tareas: lo que se consume lo provee una tarea anterior).
     Lo que no aplique se omite. -->

## T001 — [Nombre descriptivo]

**Fase:** A (Fundamentos)
**Agente:** [agente]
**Modelo:** [modelo] (según config)
**Archivos:** `ruta/nuevo.ext` (CREAR)
**Sección del plan:** [título de la sección de plan.md, p. ej. 8. Contratos de API]
**Provee:** [función, tipo o ruta que deja lista para otras tareas, o —]
**Consume:** [lo que necesita de una tarea anterior, o —]
**Depende de:** —
**Estado:** ⬜ pendiente
**Tiempo estimado:** S/M/L

### Qué hacer
[Descripción específica e inequívoca]

### Contexto
- CA cubierto: CA-001-01
- Decisión técnica: #1 del plan

### Criterio de verificación
```bash
[comando o assertion concreta]
```

### Notas
[Patrones a seguir, decisiones tomadas]

---

<!-- Solo si el proyecto tiene pantalla (sin pantalla, borra este bloque). Va la última de las que escriben código. -->

## T0NN — Pulido visual (una sola vuelta)

**Fase:** H (Verificación y limpieza)
**Agente:** desarrollador-frontend
**Archivos:** [los archivos de pantalla ya creados]
**Depende de:** [la última tarea de pantalla y de integración]
**Estado:** ⬜ pendiente

### Qué hacer
Compara cada pantalla a 360 y 1280 px con su boceto y con `DESIGN.md`, anota las diferencias y corrígelas en **una sola vuelta**. Sin funciones nuevas ni cambios de textos acordados. Lo que no se pueda mirar sin navegador queda anotado para la persona.

### Contexto
- CA cubierto: [los criterios `[pantalla]`]
- En `.estado-tareas.json`: `"parte_de_codigo_existente": true` (las pruebas ya pasan antes de empezar)

### Criterio de verificación
Las pruebas existentes siguen en verde. En un proyecto sin pantalla esta tarea no se crea.

---

## Matriz de Cobertura de CAs

| CA | Tareas que lo cubren |
|----|----------------------|
| CA-001-01 | T001, T003 |

## Diagrama de Dependencias

```
T001 ──> T003 ──> T005
T002 ──> T004
```

## Historial de Cambios

| Tarea | Anterior | Nuevo | Fecha | Notas |
|-------|----------|-------|-------|-------|
