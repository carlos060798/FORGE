---
name: effort-router
description: "Recomienda, para la fase SDD actual, cuánto razonamiento y qué nivel de modelo (alto, medio, económico) usar en cada agente, para no pagar el nivel alto donde basta uno menor. Úsala cuando quieras planificar el coste de una fase o elegir esfuerzo y modelo por agente."
compatibility: "Diseñada para Claude Code: recomienda esfuerzo y nivel de modelo por fase. En otras herramientas sirve de guía (niveles alto, medio y economico); no cambia nada por sí sola. Consulta el estado con la CLI fragua; el impacto en coste se ve con la skill token-budget."
allowed-tools: Read
metadata:
  fragua-nivel: "economico"
---

# Skill: Effort Router

> **Es una guía para el modelo, no un control.** Quien decide el nivel de cada llamada del ciclo es el motor (`core/llm-providers/niveles.js`), no esta skill.

Resumen: según la fase del proyecto, recomienda qué nivel de modelo (`alto`, `medio`, `economico`) y cuánto esfuerzo de razonamiento (`bajo`, `medio`, `alto`) usar en cada agente. Solo recomienda; depende de que tu herramienta permita ajustar esos dos valores.

## Propósito

Dos ajustes deciden cuánto cuesta y cuánto razona un agente: el **nivel de modelo** (`alto`, `medio`, `economico`, los niveles neutrales de Fragua) y el **esfuerzo de razonamiento** (`bajo`, `medio`, `alto`: cuánto piensa el modelo antes de responder). No toda fase necesita lo mismo. Esta skill lee la fase actual del proyecto y produce una tabla recomendada: qué nivel de modelo y qué esfuerzo para cada agente, para no gastar el nivel alto donde basta uno menor.

**Es una recomendación, no un cambio:** no modifica ningún archivo ni ajusta nada por sí sola. Cómo aplicar el esfuerzo y el nivel en la herramienta para la que se diseñó está en [`references/en-claude-code.md`](references/en-claude-code.md). Qué modelo concreto corresponde a cada nivel depende de tu proveedor y de tu configuración (`modelos:` en `.sdd/sdd.config.yaml`); la correspondencia que usa el registro de modelos de Fragua está en [`references/en-proveedores-de-modelos.md`](references/en-proveedores-de-modelos.md). En otras herramientas no hay equivalente confirmado de esta skill: úsala como guía.

**Ahorro por fase** (orden de magnitud, depende de tus precios):
- Fases mecánicas (pruebas, documentación, despliegue): el mayor ahorro frente a usar el nivel alto en todo.
- Fases de verificación: un ahorro intermedio.
- Fases de decisión (especificación, plan, análisis): ninguno; estas SÍ necesitan el nivel alto.

## Lo que lees primero

```bash
# Fase actual y spec activa
cat .sdd/estado.json 2>/dev/null | head -20 || echo "SIN_ESTADO"
```

## Tabla de routing por fase

### GRUPO A: nivel alto (decisiones críticas, no degradar)

| Fase SDD | Agente principal | Esfuerzo | Nivel | Razón |
|---|---|---|---|---|
| `especificacion` | arquitecto | alto | alto | Define restricciones del sistema entero |
| `planificacion` | arquitecto, critico | alto | alto | Decisiones de arquitectura irreversibles |
| `analisis` (7 dimensiones) | critico, seguridad | alto | alto | Auditoría de riesgos: los falsos negativos son costosos |
| `aclaracion` (cuando hay `[MARCADOR]`) | arquitecto | alto | alto | Ambigüedades de spec → decisiones de arquitectura |

### GRUPO B: nivel medio (trabajo técnico estándar)

| Fase SDD | Agente principal | Esfuerzo | Nivel | Razón |
|---|---|---|---|---|
| `checklist` | (sin agente dedicado) | medio | medio | Verificación mecánica contra criterios conocidos |
| `tareas` | (sin agente dedicado) | medio | medio | Descomposición mecánica de plan → tareas |
| `implementacion` (backend/API) | desarrollador-backend, disenador-api | medio | medio | Implementación con spec clara |
| `implementacion` (frontend) | desarrollador-frontend | medio | medio | Implementación con spec clara |
| `verificacion` | verificador-implementacion | medio | medio | Cruzar criterios de aceptación: está bien definido |
| `qa` | tester | medio | medio | Orquestar pruebas de navegador: mecánico pero con estado |
| `snapshot` | (sin agente dedicado) | bajo | medio | Serializar el estado actual |

### GRUPO C: nivel económico (operaciones mecánicas puras)

| Fase SDD | Agente principal | Esfuerzo | Nivel | Razón |
|---|---|---|---|---|
| `aclaracion` (sin marcadores) | (sin agente dedicado) | bajo | economico | Solo formatear preguntas conocidas |
| `implementacion` (tests) | tester | bajo | economico | Pruebas unitarias con spec y código claros |
| `implementacion` (docs) | documentador | bajo | economico | Documentar código ya escrito |
| `deploy` | operaciones | bajo | economico | Ejecutar scripts de CI/CD predefinidos |
| `canary` | operaciones | bajo | economico | Igual que deploy |
| `release` | (sin agente dedicado) | bajo | economico | Actualizar versiones y CHANGELOG |
| `retro` | (sin agente dedicado) | bajo | economico | Formato de retrospectiva estructurado |

## Output que produces

Dado el JSON de `.sdd/estado.json`, imprime el bloque de configuración recomendada:

```
EFFORT ROUTER — Configuración recomendada
Fase detectada: {FASE}

AGENTE               | NIVEL      | ESFUERZO | GRUPO
{agente}             | {nivel}    | {esfuerzo} | {A/B/C}

Agentes en Grupo B: {N}   Agentes en Grupo C: {N}
Ahorro estimado de la fase frente a «alto en todo»: ~{%}% (con los precios de tu configuración)

Atención: son valores por defecto para la fase «{FASE}». Si la tarea actual tiene
ambigüedad estructural, sube al nivel alto el agente afectado.
```

### Cálculo del ahorro estimado

Toma los precios por millón de tokens de tu configuración (`precios:` en `.sdd/sdd.config.yaml`, o la lista incluida en `core/precios.js`, cuya fecha de revisión muestran `fragua status` y `fragua doctor`). Para la fase actual, suma los agentes activos de cada grupo y calcula el delta frente a «todos en nivel alto».

**Ejemplo con precios inventados** (sustitúyelos por los tuyos): si el nivel medio costara el 60 % del alto y el económico el 20 %, en la fase `implementacion` con 3 agentes en el grupo B y 2 en el C:

```
Ahorro estimado: ((3 × 0,40) + (2 × 0,80)) / 5 = ~56 %
```

## Observabilidad por nivel (registro de modelos)

Fragua registra en `consumo.jsonl` qué modelo correspondería a cada agente según su nivel. Es un **registro de observabilidad**, no un enrutado real en tiempo de ejecución: los agentes usan el nivel que declaran. La lógica vive en `guardian/model-registry.js`. Qué modelo concreto sale de cada nivel y por qué proveedor, en [`references/en-proveedores-de-modelos.md`](references/en-proveedores-de-modelos.md).

Reglas fijas del registro: los agentes del Grupo A (`arquitecto`, `critico`, `revisor`, `seguridad`, `asesor-datos`, `product-designer`) siempre usan el nivel alto; si no hay proveedor alternativo, todo cae en el proveedor por defecto.

## Cómo aplicar las recomendaciones

Las recomendaciones son de sesión: no tocan los archivos de los agentes.

1. Para la sesión actual, ajusta el esfuerzo y el modelo en tu herramienta (ver [`references/en-claude-code.md`](references/en-claude-code.md)).
2. Para un cambio permanente en un proyecto instalado, edita la copia del agente en la carpeta de tu herramienta (una actualización de Fragua puede volver a escribirla). Solo si trabajas en el repositorio de Fragua: cambia la línea `nivel:` (`alto`, `medio` o `economico`) en `agents/{nombre}.md` y regenera las copias con `node scripts/generar-anfitriones.mjs`, un guion que no viaja en las instalaciones.
3. Para registrar que usaste el router en la sesión, añade la entrada al registro de consumo con `/sdd.estado consumo`.

## Notas

- Se invoca desde `/sdd.optimizar` como PASO 2 cuando hay alertas de fan-out.
- Con presupuesto de tokens restringido, úsala junto con `token-budget` para ver el impacto económico real.
- Regla de oro: **si el agente toma una decisión que no se puede deshacer → nivel alto. Si ejecuta una decisión ya tomada → medio o económico.**
