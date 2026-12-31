---
id: [ID]
titulo: "[TITULO_HUMANO]"
tamano: pequeño  # micro | pequeño | mediano | grande
estado: borrador  # borrador | en_revision | aprobada | en_implementacion | completada
creada: [FECHA]
actualizada: [FECHA]
autor: humano  # humano | importado
pruebas_en: equipo  # dónde corren las pruebas: equipo (normal, sin aislamiento) | docker (aislado, opcional)
constitucion_version: [X.Y.Z]
etiquetas: []
---

# Especificación: [TITULO]

## 1. Contexto y Motivación

[2-4 frases. POR QUÉ se necesita esto. Qué problema resuelve. Motivación de negocio o usuario, NO técnica.]

## 2. Objetivo

[QUÉ debe lograr cuando esté terminado. 1-3 frases declarativas. Sin detalles de implementación.]

## 3. Usuarios y Actores

| Actor | Rol | Necesidad principal |
|-------|-----|---------------------|
| [Actor 1] | [rol] | [qué quiere lograr] |

## 4. Historias de Usuario

### HU-001: [Título corto]
**Como** [tipo de usuario]
**Quiero** [acción/capacidad]
**Para** [beneficio/valor]

**Criterios de aceptación:**
- [ ] **CA-001-01**: [criterio testeable] (P1)
- [ ] **CA-001-02**: [criterio testeable] (P1)
- [ ] **CA-001-03**: [criterio testeable] (P2)

## 5. Escenarios de Uso

### Escenario 1: Caso feliz
**Dado** [estado inicial]
**Cuando** [acción del actor]
**Entonces** [resultado esperado]

### Escenario 2: Caso de error
**Dado** [precondición]
**Cuando** [acción incorrecta]
**Entonces** [manejo de error esperado]

### Escenario 3: Caso borde
**Dado** [precondición borde]
**Cuando** [acción]
**Entonces** [comportamiento esperado]

### Diagramas (si aplica)
<!-- Si la funcionalidad tiene pantalla o un objeto con estados, añade los diagramas (skill diagramas). Cada uno con su
     versión en texto debajo. Si no aplica, borra esta subsección. -->

**Flujo de usuario** (finales: exito, error, vacio, cancelacion; cada uno con su criterio):
```mermaid
flowchart TD
  inicio([La persona abre la pantalla]) --> accion[Hace la tarea]
  accion --> exito([exito: la tarea queda hecha · CA-001-01])
  accion --> error([error: no se hizo y nada cambia · CA-001-02])
  inicio --> vacio([vacio: todavía no hay datos · CA-001-03])
  accion --> cancelacion([cancelacion: vuelve sin cambios · CA-001-04])
```
En texto: [versión en texto del flujo, paso a paso, con cada final y su criterio].

**Estados de la pantalla** (vacío, carga, error, con datos):
```mermaid
stateDiagram-v2
  [*] --> Cargando
  Cargando --> Vacia
  Cargando --> ConDatos
  Cargando --> Error
  Error --> Cargando: Reintentar
```
En texto: [versión en texto de los estados].

Criterios de pantalla: marca con `[pantalla]` los criterios que se ven en una pantalla y cita su boceto (`.sdd/diseno/pantallas/NN-*.html`). Toda pantalla con datos tiene criterio de vacío, de carga y de error, y uno de teclado y foco (skill interfaz-base).

### Criterios de flujo
Si la funcionalidad tiene pantalla o cambia datos, escribe como criterios (marca con `[pantalla]` los que se ven):

- Lo que borra o no se puede revertir se puede **confirmar o deshacer**.
- El éxito y el error se ven **distintos** y dicen qué pasó.
- Los estados **vacío** y de **carga** de lo que muestra datos.
- **Cada dato que se pide** aparece después donde se promete.

Si no aplica, borra esta subsección.

## 6. Requisitos Funcionales

- **RF-001**: El sistema DEBE [acción específica]
- **RF-002**: El sistema DEBE [acción específica]
- **RF-003**: El sistema NO DEBE [acción prohibida]

## 7. Requisitos No Funcionales

| Categoría | Requisito | Métrica |
|-----------|-----------|---------|
| Rendimiento | [requisito] | [métrica] |
| Seguridad | [requisito] | [criterio] |
| Disponibilidad | [requisito] | [SLO] |
| Accesibilidad | [requisito] | [estándar] |

## 8. Fuera de Alcance (Exclusiones Explícitas)

- ❌ [Cosa que NO se hará]
- ❌ [Cosa que NO se hará]

<!-- Si cambia o quita algo que ya rige (.sdd/VIGENTE.md), añade aquí esta sección. El criterio ajeno va sin «CA-»:
## Cambios en lo vigente
- Cambia el criterio 001-02 de `2026-12-01-pagos` por CA-001-01
- Retira el criterio 001-03 de `2026-12-01-pagos`
Y encima de los criterios, una línea «Área: nombre» para agruparlos. -->

## 9. Dependencias y Asunciones

### Dependencias
- [Otra spec, feature, servicio externo]

### Asunciones
- [Lo que se asume]
- [NECESITA_ACLARACION]: [si hay algo asumido sin certeza]

## 10. Términos del Dominio

- **[Término]**: [definición]

## 11. Preguntas Abiertas

- [ ] [NECESITA_ACLARACION]: [pregunta crítica]
- [ ] [POR_DECIDIR]: [decisión pospuesta]

## 12. Criterios de Éxito Medibles

- [Métrica 1 con número]
- [Métrica 2 con número]

## 13. Referencias

- [Issue, mockup, doc relacionado]

## 14. Historial de Aclaraciones

| # | Categoría | Pregunta | Decisión | Fecha |
|---|-----------|----------|----------|-------|
