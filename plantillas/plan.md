---
spec_id: [SPEC_ID]
plan_id: [SPEC_ID]-plan
estado: pendiente_aprobacion  # pendiente_aprobacion | aprobado | obsoleto
creado: [FECHA]
constitucion_version: [X.Y.Z]
agentes_participantes: []
---

# Plan Técnico: [TITULO_SPEC]

<!-- Cada tarea cita la sección de este plan que necesita por su título (campo `seccion_plan`, p. ej.
     «8. Contratos de API», o una lista de títulos): no repitas títulos y no los cambies sin actualizar las tareas.
     Quien escribe las pruebas ve solo las secciones citadas: deja ahí los formatos que necesita. -->

## 1. Resumen Ejecutivo

[3-5 frases. Qué se va a construir técnicamente, con qué tecnología, en qué archivos principales.]

## 2. Verificación de Constitución (Constitution Check)

| Principio | Cumple | Justificación |
|-----------|--------|--------------|
| Principio I | ✅/❌/⚠️ | [explicación] |
| Principio II | ✅ | [explicación] |

> Si hay ❌ o ⚠️: documentar en sección "Complejidad Justificada" o detener el plan.

## 3. Enfoque Técnico

[2-4 párrafos del enfoque elegido y por qué.]

### Diagramas (si aplica)
<!-- Si el plan toca varios componentes o un modelo de datos, añade los diagramas (skill diagramas), cada uno con su
     versión en texto debajo. Si no aplica, borra esta subsección. -->

**Arquitectura:**
```mermaid
flowchart LR
  cliente[Cliente] -->|pide| servicio[Servicio]
  servicio -->|lee y guarda| datos[(Datos)]
```
En texto: [quién llama a quién y para qué].

**Datos:**
```mermaid
erDiagram
  ENTIDAD_A ||--o{ ENTIDAD_B : tiene
```
En texto: [entidades, relaciones y cardinalidad].

## 4. Decisiones Técnicas

| # | Decisión | Opción elegida | Alternativas descartadas | Razón |
|---|----------|---------------|--------------------------|-------|
| 1 | [decisión] | [opción] | [otras] | [razón concreta] |

> Decisiones no triviales también se documentan como ADR en `.sdd/arquitectura/`.

## 5. Estructura de Carpetas Afectada

```
[Diagrama de árbol mostrando dónde van los archivos nuevos]
```

## 6. Archivos Afectados

| Acción | Ruta | Propósito | Agente responsable |
|--------|------|-----------|--------------------|
| CREAR | `ruta/archivo.ext` | [qué hace] | desarrollador-backend |
| MODIFICAR | `ruta/existente.ext` | [qué cambia] | desarrollador-backend |
| ELIMINAR | `ruta/obsoleto.ext` | [por qué] | — |

## 7. Modelo de Datos

### Entidades nuevas
```[lenguaje]
// Tipos / interfaces / schemas
```

### Cambios en entidades existentes
[Migraciones requeridas]

### Queries críticas
[SQL/NoSQL queries importantes con justificación de índices]

## 8. Contratos de API

### Endpoints / Operaciones nuevas
```yaml
# OpenAPI / GraphQL schema / proto / etc
```

### Cambios en endpoints existentes
[Breaking? Si sí, plan de migración]

### Eventos / Mensajes (si aplica)
[Topics, formatos, idempotencia]

## 9. Estrategia de Tests

### Tests unitarios
- Qué unidades se testean
- Mocks necesarios

### Tests de integración
- Qué integraciones se prueban

### Tests E2E (si aplica)
- Flujos críticos a cubrir

## 10. Dependencias Nuevas

| Paquete | Versión | Justificación | Alternativas |
|---------|---------|--------------|-------------|
| [paquete] | [versión] | [por qué] | [otras] |

## 11. Riesgos Técnicos

| # | Riesgo | Probabilidad | Impacto | Mitigación |
|---|--------|--------------|---------|-----------|
| 1 | [riesgo] | A/M/B | A/M/B | [acción] |

## 12. Plan de Implementación en Fases

### Fase A: Fundamentos
[Tipos, interfaces, schemas, migraciones]

### Fase B: Tests primero (si TDD)

### Fase C: Capa de datos

### Fase D: Lógica de negocio

### Fase E: Interfaz / API

### Fase F: UI (si aplica)

### Fase G: Integración

### Fase H: Verificación

## 13. Cambios Breaking

[Lista de cambios que rompen compatibilidad. Vacío si ninguno.]

## 14. Métricas y Observabilidad

[Qué loguear / métricas a exponer / alarmas]

## 15. Complejidad Justificada

[Solo si hay desviaciones de la constitución que se justifican.]

## 16. Estimación

- Complejidad global: [Baja / Media / Alta]
- Tareas estimadas: [N]

## 17. Aportes por Agente

### Arquitecto
[Decisiones de alto nivel]

### Diseñador de API
[Diseño de contratos]

### Asesor de datos
[Decisiones de BD]

### Crítico
[Riesgos identificados]

### Seguridad
[Consideraciones]

## 18. Contrato de despliegue

<!-- Rellénalo si el plan publica algo. Si no se publica nada, borra esta sección. -->

| Campo | Valor |
|-------|-------|
| Entornos | [nombres; cuál es producción] |
| Criterio de éxito | [comprobable: dirección que responde, orden que sale con 0] |
| Vuelta atrás | [orden o pasos exactos; si se ha probado; qué datos no se recuperan] |
| Señales a vigilar | [errores, tiempos o registros, y durante cuánto] |
| Secretos | [nombre y dónde vive cada uno; nunca su valor] |
| Quién confirma | [persona que autoriza cada acción sobre producción] |

## 19. Cómo se abre

<!-- Lo lee `fragua abrir` para enseñar lo construido. Orden: una sola, sin «&&». Dirección: solo si el programa no
     usa la variable PORT ni escribe su dirección al arrancar. Una página con index.html, una biblioteca o una
     herramienta de terminal no lo necesitan: borra esta sección. -->

- **Orden para arrancar:** `[npm start, python app.py…]`
- **Dirección:** `[http://localhost:3000]`
