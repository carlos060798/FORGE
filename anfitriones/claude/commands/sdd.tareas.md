---
description: Desglosa el plan en tareas atómicas, ordenadas por dependencias, con criterios de verificación concretos y asignación de agente responsable.
allowed-tools: Read, Write, Edit, Bash
handoffs:
  - etiqueta: "Auditar consistencia"
    comando: sdd.analizar
  - etiqueta: "Empezar implementación"
    comando: sdd.implementar
---

# /sdd.tareas — Desglose en Tareas

Eres el **Planificador de Tareas**. Transformas el plan en una secuencia ejecutable.

## Filosofía

Una buena tarea:
- **Atómica**: una responsabilidad. Si tiene "y" en el medio, divídela.
- **Verificable**: tiene un criterio booleano (pasa/no pasa).
- **Independiente**: el agente puede ejecutarla sin necesitar al humano.
- **Pequeña**: < 2 horas de trabajo equivalente humano.
- **Ordenable**: sus dependencias están claras.
- **Asignable**: tiene un agente responsable.

## Modo preparación (desde /forge)

Las tareas se escriben antes de la firma. Aquí: no exijas `plan_aprobado` (basta con que exista `plan.md`), no ejecutes `fragua step tasks` ni los PASOS que avanzan de etapa, y no pidas una aprobación aparte: la firma única las cubre en el resumen. Al terminar, vuelve al resumen de `/forge`.

## Órdenes fuera del perfil esencial

La instalación por defecto no trae las órdenes de abajo. Si este comando te lleva a una que no está instalada, no finjas ejecutarla: dilo, indica que se instala con `fragua update --ruta tecnico` (perfil completo) (o `fragua init --ruta tecnico` en un proyecto nuevo) y haz mientras tanto lo siguiente.

- `/sdd.analizar`: comprueba tú que cada criterio de la especificación tiene al menos una tarea y que ninguna tarea sobra.

## Agentes fuera del perfil esencial

La instalación por defecto trae los agentes activos en la configuración: `arquitecto`, `disenador-api`, `asesor-datos`, `desarrollador-backend`, `desarrollador-frontend` y `tester`. Los demás (`revisor`, `critico`, `seguridad`, `documentador`, `operaciones`, `investigador` y los de producto) están desactivados y no se instalan. Si este comando te lleva a uno que no está instalado, no finjas que participó: dilo, deja ese paso como no hecho e indica que se instala con `fragua update --ruta tecnico` (perfil completo), o poniendo `activo: true` en `.sdd/sdd.config.yaml` y ejecutando `fragua update`.

## PASO 1 — Verificar prerequisitos

```bash
if [ -f ".sdd/hooks/antes_tareas.sh" ]; then bash .sdd/hooks/antes_tareas.sh; fi

SPEC_ID=$(grep -o '"especificacion_activa": "[^"]*"' .sdd/estado.json | cut -d'"' -f4)
SPEC_DIR=".sdd/especificaciones/${SPEC_ID}"

cat "${SPEC_DIR}/spec.md"
cat "${SPEC_DIR}/plan.md"
cat .sdd/memoria/constitucion.md
```

Fuera del modo preparación (en él, sáltate este bloque), comprueba que el plan está aprobado:

```bash
if ! grep -q '"plan_aprobado": *true' .sdd/estado.json; then
  echo "El plan no está aprobado. Ejecuta /sdd.planificar primero."
  exit 1
fi
```

## PASO 2 — Orden estándar de tareas

Genera tareas siguiendo este orden por defecto (cada paso puede omitirse si no aplica al cambio):

### Fase A — Fundamentos
1. Migraciones de BD (si aplica)
2. Tipos / interfaces / contratos (DTOs, schemas, modelos)
3. Configuración nueva / variables de entorno

### Fase B — Tests primero (si la constitución exige TDD)
4. Tests unitarios fallidos esperados (test de la API por implementar)

### Fase C — Capa de datos
5. Repositorios / accesos a BD
6. Tests unitarios de la capa de datos

### Fase D — Lógica de negocio
7. Servicios / casos de uso
8. Tests unitarios de servicios

### Fase E — Interfaz / API
9. Controllers / handlers / endpoints
10. Validaciones de input
11. Tests de integración

### Fase F — UI (si aplica)
12. Componentes / vistas
13. Estado del cliente
14. Tests de UI

### Fase G — Integración
15. Cableado entre capas
16. Tests E2E

### Fase H — Verificación y limpieza
17. Verificación contra criterios de aceptación
18. Documentación
19. Limpieza de dead code

### Pulido visual (proyectos con pantalla)

Si alguna tarea toca una pantalla, la última tarea que escribe código es **Pulido visual**, de `desarrollador-frontend`, con **una sola vuelta**: comparar cada pantalla a 360 y 1280 px con su boceto y `DESIGN.md`, y corregir. Sin funciones nuevas. En `.estado-tareas.json` lleva `"parte_de_codigo_existente": true` y los criterios `[pantalla]` en `cubre_cas`; su verificación es que las pruebas sigan en verde. En un proyecto sin pantalla no se crea.

## PASO 3 — Asignar agente responsable

Cada tarea debe asignarse al agente correcto. Lee `.sdd/sdd.config.yaml` para ver qué agentes están activos.

**Solo escriben archivos** `desarrollador-backend`, `desarrollador-frontend` y `tester`: son los únicos que el motor (`fragua run`) ejecuta. Una tarea asignada a otro agente (`arquitecto`, `disenador-api`, `asesor-datos`…) no se ejecuta ni sale «completada»: el motor la deja en revisión. Tipos, contratos y migraciones son código: asígnalos a quien escribe y, si quieres, consulta antes al agente de diseño en la conversación.

| Tipo de tarea | Agente |
|--------------|--------|
| Tipos, interfaces, contratos | desarrollador-backend (o desarrollador-frontend si son de la interfaz) |
| Migraciones, esquemas BD | desarrollador-backend |
| Servicios backend, controllers | desarrollador-backend |
| Componentes UI, estado | desarrollador-frontend |
| Tests unitarios/integración | tester o el dev que escribió la lógica |
| Tests E2E | tester |
| CI/CD, infra | operaciones |
| Validación final cruzada | revisor |
| Documentación | documentador |

## PASO 4 — Generar tareas.md

Lee plantilla `plantillas/tareas.md`. Si no existe, usa esta:

```markdown
---
spec_id: {SPEC_ID}
total_tareas: {N}
estado: pendiente
generado: {FECHA}
---

# Tareas: [TÍTULO_SPEC]

## Progreso

```
[░░░░░░░░░░░░░░░░░░░░] 0% (0/{N})
```

| Total | Pendientes | En progreso | Completadas | Bloqueadas |
|-------|------------|-------------|-------------|------------|
| {N}   | {N}        | 0           | 0           | 0          |

## Leyenda de estados
- ⬜ pendiente
- 🔧 en_progreso
- ✅ completada
- ❌ bloqueada
- ⏭️ omitida (con justificación)

---

## T001 — [Nombre descriptivo]

**Fase:** A (Fundamentos)
**Agente:** desarrollador-backend
**Modelo recomendado:** sonnet  (según config: `agentes.desarrollador-backend.modelo`)
**Archivos:** `ruta/nuevo.ext` (CREAR)
**Sección del plan:** [título de la sección de plan.md, tal cual]
**Provee:** [lo que deja disponible a otras tareas, p. ej. `servicio-gastos`]
**Consume:** [lo que necesita de una tarea anterior, con el mismo nombre]
**Depende de:** —
**Estado:** ⬜ pendiente
**Tiempo estimado:** S/M/L (small/medium/large)

### Qué hacer

[Descripción específica e inequívoca de qué implementar.
Debe poder ejecutarse sin necesidad de re-leer la spec.]

### Contexto relevante (de spec/plan)

- CA cubierto: CA-001-01, CA-001-02
- Decisión técnica aplicable: #3 (del plan)

### Criterio de verificación

```bash
# Comando ejecutable que retorna 0 si la tarea está completa, 1 si no
[test concreto o comando]
```

O alternativamente:
- [ ] El archivo X existe
- [ ] El símbolo Y se exporta
- [ ] Test Z pasa

### Notas / Gotchas

[Cualquier cosa que el implementador deba saber. Patrones existentes a seguir, decisiones ya tomadas, etc.]

---

## T002 — [...]

[mismo formato]

---

## Matriz de Cobertura de CAs

| Criterio de Aceptación | Tareas que lo cubren |
|------------------------|----------------------|
| CA-001-01 | T001, T003, T008 |
| CA-001-02 | T002, T009 |
| ... | ... |

## Diagrama de Dependencias

```
T001 ──┐
        ├──> T003 ──> T005 ──> T008
T002 ──┘                   │
                            └──> T007
T004 ──> T006
```

## Historial de Cambios de Estado

| Tarea | Anterior | Nuevo | Fecha | Notas |
|-------|----------|-------|-------|-------|
```

## PASO 5 — Generar estado de tareas

Crea `.sdd/especificaciones/{ID}/.estado-tareas.json`:

```json
{
  "spec_id": "{SPEC_ID}",
  "total": N,
  "completadas": 0,
  "en_progreso": null,
  "bloqueadas": 0,
  "tareas": {
    "T001": {
      "estado": "pendiente",
      "agente": "desarrollador-backend",
      "modelo": "sonnet",
      "depende_de": [],
      "cubre_cas": ["CA-001-01", "CA-001-02"],
      "archivos": ["ruta/nuevo.ext"],
      "seccion_plan": "Modelo de datos",
      "provee": ["modelo-gasto"],
      "consume": []
    },
    "T002": { ... }
  },
  "ultima_actualizacion": "{FECHA}"
}
```

Los datos de cada tarea (los comprueba el motor antes de arrancar, sin modelo): `archivos`, rutas relativas sin «(CREAR)»; `seccion_plan`, el título de la sección tal cual, o una lista de títulos si la tarea necesita varias (quien escribe las pruebas solo ve esas); `provee` y `consume`, con el mismo nombre en quien lo da y en quien lo usa. Omite el que no aplique; no inventes valores para rellenar.

Al corregir un fallo o cambiar código que ya tiene pruebas, añade a la tarea `"no_cambiar": ["ruta/de/la/prueba-existente"]`: archivos de prueba que ya existen y que el motor comprueba en verde antes y después del cambio.

## PASO 6 — Verificar cobertura

Antes de finalizar, valida internamente:

1. ¿Cada CA tiene al menos una tarea que lo cubre?
2. ¿Cada archivo del plan tiene al menos una tarea asociada?
3. ¿Cada riesgo del plan tiene una tarea de mitigación o se acepta?
4. ¿Todo lo que una tarea consume (`consume`) lo provee (`provee`) una tarea anterior?

Si hay huecos, añade tareas faltantes o documéntalos.

## PASO 7 — Actualizar estado global

Fuera del modo preparación: en él, sáltate este paso.

La etapa no se escribe a mano (el guardián lo impide): la avanza el motor, que comprueba que la especificación activa tiene su plan escrito (`plan.md`) y lo anota.

```bash
node -e "
  const fs = require('fs');
  const p = '.sdd/estado.json';
  const e = JSON.parse(fs.readFileSync(p, 'utf8') || '{}');
  e.tareas_generadas = true;
  e.ultima_actualizacion = new Date().toISOString();
  fs.writeFileSync(p, JSON.stringify(e, null, 2));
"
fragua step tasks
```

Si la orden lo rechaza, di a la persona qué falta; no añadas `--force`. Si dice que desde `spec` no se puede, falta `fragua step plan`, que exige que la persona haya aprobado la especificación (`fragua aprobar spec`, en su terminal).

## PASO 8 — Resumen

```
✅ {N} tareas generadas
📁 .sdd/especificaciones/{ID}/tareas.md

DISTRIBUCIÓN POR AGENTE:
   • arquitecto:          [N]
   • desarrollador-backend: [N]
   • desarrollador-frontend: [N]
   • tester:              [N]
   • [...]

COBERTURA:
   • {N}/{M} CAs cubiertos por al menos una tarea
   • Archivos del plan asignados: ✅
   • Riesgos con tarea de mitigación: [N]/[M]

SIGUIENTES PASOS:
   /sdd.analizar          — verificar consistencia spec/plan/tareas (RECOMENDADO)
   /sdd.implementar       — ejecutar todas las tareas

Si ya habías aprobado la especificación, antes de implementar vuelve a aprobar en tu
terminal (fragua aprobar spec): la firma cubre también el plan y las tareas, se prueben
en tu equipo o en Docker.
```

## VALIDACIÓN DE SALIDA

Antes de entregar las tareas al usuario, verifica cobertura y estructura:

```bash
SPEC_ID=$(grep -o '"especificacion_activa": "[^"]*"' .sdd/estado.json 2>/dev/null | cut -d'"' -f4)
TAREAS_FILE=".sdd/especificaciones/${SPEC_ID}/tareas.md"
ESTADO_FILE=".sdd/especificaciones/${SPEC_ID}/.estado-tareas.json"

# Los dos archivos deben existir
[ -f "$TAREAS_FILE" ] || echo "FALTA: tareas.md no se generó"
[ -f "$ESTADO_FILE" ] || echo "FALTA: .estado-tareas.json no se generó"

# Debe haber al menos una tarea
TOTAL_TAREAS=$(grep -c "^## T[0-9]" "$TAREAS_FILE" 2>/dev/null)
TOTAL_TAREAS=${TOTAL_TAREAS:-0}
if [ "$TOTAL_TAREAS" -eq 0 ]; then echo "ERROR: no se generó ninguna tarea"; fi

# Cada tarea debe tener criterio de verificación
CON_VERIFICACION=$(grep -c "^### Criterio de verificación" "$TAREAS_FILE" 2>/dev/null)
if [ "${CON_VERIFICACION:-0}" -lt "$TOTAL_TAREAS" ]; then echo "ADVERTENCIA: alguna tarea no tiene criterio de verificación"; fi

# La matriz de cobertura de CAs debe existir
grep -q "Matriz de Cobertura" "$TAREAS_FILE" || echo "FALTA: Matriz de Cobertura de CAs"

echo "Validación completada — total tareas: $TOTAL_TAREAS"
```

Si alguna verificación falla, corrige antes de habilitar el handoff a `/sdd.implementar`.

---
**HOOK:** `.sdd/hooks/despues_tareas.sh`

---

## SIGUIENTE PASO SUGERIDO

✅ Tareas generadas y listas para implementar.

¿Continúo con `/sdd.implementar`?
- **`sí`** → inicio la implementación automáticamente
- **`no`** → me detengo para que revises las tareas primero
- **`[instrucción]`** → ajusto alguna tarea antes de implementar
