---
name: sdd-construir
description: "Pipeline completo de Fragua. Si no hay IR, interpreta primero. Si no hay diseño, diseña. Luego mapea spec → planifica → tareas → implementa. Punto de entrada único para convertir una idea en código."
allowed-tools: Read Write Bash Agent
metadata:
  forge-comando: "sdd.construir"
---

# /sdd.construir — Pipeline Completo

**Uso:**
```
/sdd.construir
/sdd.construir --desde-spec    ← salta directo a planificar (si ya hay spec)
/sdd.construir --solo-spec     ← genera solo la spec, no continúa
/sdd.construir --forzar        ← ignora checkpoints y vuelve a ejecutar todo
```

---

## LÓGICA DE ENTRADA

### Verificar estado del proyecto

```bash
node -e "
  const fs = require('fs');
  const estado = JSON.parse(fs.existsSync('.sdd/estado.json') ? fs.readFileSync('.sdd/estado.json', 'utf8') : '{}');
  console.log(JSON.stringify({
    tiene_ir: !!estado.ir_generado && fs.existsSync('.sdd/ir.json'),
    tiene_design: !!estado.product_design_aprobado && fs.existsSync('.sdd/product-design.json'),
    design_pendiente: !estado.product_design_aprobado && fs.existsSync('.sdd/product-design.json'),
    tiene_spec: !!(estado.spec_activa ?? estado.especificacion_activa),
    pipeline_step: estado.pipeline_step || 'inicio'
  }));
"
```

### Árbol de decisión:

```
¿Tiene IR?
  NO → invocar /sdd.interpretar
       [esperar input del usuario]
       [volver a /sdd.construir después]

  SÍ → ¿Tiene ProductDesign confirmado por la persona?
         NO → si no hay diseño: invocar /sdd.diseñar
              si está pendiente: preguntar a la persona si lo da por bueno
              [solo con su sí: /sdd.diseñar confirmar; sin él no se sigue]

         SÍ → PASO 1: Mapear IR + Design → Spec draft
              PASO 2: /sdd.especificar (con spec draft como base, modo preparación)
              PASO 3: /sdd.planificar (modo preparación)
              PASO 4: /sdd.tareas (modo preparación)
              FIRMA: una sola firma, con el resumen de /forge. Aquí se detiene.
              PASO 5: /sdd.implementar (solo con la firma hecha)
```

---

## PASO 1 — Mapear IR + ProductDesign → Spec Draft

```bash
# Verificar que tenemos los inputs
if [ ! -f ".sdd/ir.json" ] || [ ! -f ".sdd/product-design.json" ]; then
  echo "Error: Falta IR o ProductDesign"
  exit 1
fi

# Mapear IR + ProductDesign → spec-draft. Una instalación de proyecto NO contiene `core/`: si el mapper está
# junto al paquete, se usa; en cualquier otro caso se usa la orden del CLI, que funciona en cualquier herramienta de código.
MAPPER="{{raiz-paquete}}/core/ir-to-spec-mapper.js"
if [ -f "$MAPPER" ]; then
  node "$MAPPER"
else
  fragua mapear-ir
fi

# El mapper genera .sdd/spec-draft.json con:
# - user_stories[] ← de features.core del IR
# - functional_requirements[] ← de core_screens del ProductDesign
# - actors[] ← del IR
# - non_functional_requirements[]
# - out_of_scope[]
```

Mostrar al usuario:

```
📋 SPEC DRAFT GENERADA
─────────────────────────────
[N] historias de usuario (US-001 a US-00N)
[M] requerimientos funcionales (RF-001 a RF-00M)
Actores: [lista]

¿Continuar al plan de implementación?
  ↵ Enter → continuar
  m → ver spec completa primero
  e → editar spec antes de continuar
```

Si `--solo-spec`, terminar aquí y sugerir `/sdd.especificar`.

---

## PASO 2 — Especificación

Invocar `/sdd.especificar` con la spec-draft como base:

```bash
# El comando especificar lee .sdd/spec-draft.json si existe
# y lo usa como punto de partida en lugar de empezar de cero
/sdd.especificar
```

Después de especificar, la spec queda en `.sdd/` en el formato de sdd-lite.

---

## PASO 3 — Planificar

En modo preparación: sin `fragua step` y sin aprobaciones sueltas. Hay **una sola firma**, después de las tareas.

```bash
/sdd.planificar
```

Genera el plan de implementación basado en la spec.

---

## PASO 4 — Crear Tareas

```bash
/sdd.tareas
```

Descompone el plan en tareas atómicas implementables.

---

## La firma única

Enseña el resumen de una pantalla que describe `/forge` (criterios, diseño, plan, tareas, dónde corren las pruebas, proveedor y tope) y detente. La persona ejecuta `fragua aprobar spec` en su terminal; tú no la ejecutas. Cuando diga que ya firmó, `fragua step plan` y `fragua step tasks`.

---

## PASO 5 — Implementar

```bash
/sdd.implementar
```

Genera el código base según las tareas.

---

## Progreso visual

Durante la ejecución, muestra el progreso del pipeline:

```
Fragua PIPELINE — [product.name]
═══════════════════════════════════════
  ✅ Idea interpretada (IR v1)
  ✅ Diseño aprobado (3 pantallas, stack: la tecnología elegida)
  🔄 Generando spec...
  ⭕ Plan pendiente
  ⭕ Tareas pendientes
  ⭕ Implementación pendiente
═══════════════════════════════════════
```

Con la firma hecha (antes no se avanza), avanzar la etapa **con el motor**, no escribiendo `.sdd/estado.json` a mano (el guardián bloquea escribir `pipeline_step` y `spec_aprobado`, y pasar de `spec` a `plan` exige el registro firmado de `fragua aprobar spec`):

```bash
fragua step <spec|plan|tasks|code|done>
```

A `code` solo se pasa con una prueba en rojo registrada, y a `done` con las tareas cerradas y una verificación en verde de lo que hay: la dejan `fragua run` (abre la construcción él mismo) y `fragua verificar --registrar`. Si `fragua step` lo rechaza, di a la persona qué falta. No añadas `--force` por tu cuenta: avanzar sin evidencia lo decide ella.

---

## Al terminar

```
═══════════════════════════════════════════
✅ PROYECTO CONSTRUIDO
═══════════════════════════════════════════

[product.name] está listo.

Lo que se generó:
  ✅ IR → .sdd/ir.json
  ✅ Diseño → .sdd/product-design.json
  ✅ Wireframe → .sdd/diseño/wireframe-pantalla-principal.html
  ✅ Spec → .sdd/[spec].md
  ✅ Plan → .sdd/[plan].md
  ✅ Tareas → .sdd/[tareas].md
  ✅ Código base → [carpeta del proyecto]

¿Qué sigue?
  /sdd.implementar     → implementar las tareas pendientes
  /sdd.exportar        → empaquetar para compartir o desplegar
  /sdd.estado          → ver el estado completo del proyecto
```

---

## Manejo de errores

Si un paso falla:

```
⚠️ El paso [nombre] encontró un problema:
  [descripción del error]

Opciones:
  r → reintentar el paso
  s → saltar y continuar
  i → inspeccionar manualmente
  q → salir (el progreso está guardado)
```

El estado guardado en `estado.json` permite retomar donde se quedó.

## En Claude Code

Según la documentación de Claude Code, en un plugin esa herramienta expone la raíz del plugin instalado en una variable de entorno, que es la que usa el `MAPPER` del PASO 1. Si no estuviera definida y el mapper no se encontrara en `core/`, búscalo en la carpeta del plugin instalado: `$HOME/.claude/plugins/sdd-es/core/ir-to-spec-mapper.js`. Sin probar al escribir esto.
