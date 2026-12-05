# Especificación: iniciar desde una plantilla deja una configuración válida

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-05
> Origen: auditoría de entrega sobre `b043b23`, hallazgo E-07.

## 1. Contexto y motivación

Iniciar un proyecto con una de las plantillas termina diciendo que todo fue bien, y acto seguido el diagnóstico estricto y la validación de la configuración la rechazan porque le faltan secciones obligatorias. La plantilla sustituía entera la configuración por un texto corto.

## 2. Objetivo

Un proyecto recién iniciado desde una plantilla tiene una configuración que las propias órdenes de comprobación aceptan.

## 3. Requisitos y criterios de aceptación

- **CA-001-01** Con cada plantilla disponible, y con cualquiera de los dos perfiles de instalación, la validación de la configuración la da por válida y el diagnóstico estricto no señala ningún problema de configuración.
- **CA-001-02** Lo que la plantilla define (nombre y tipo del proyecto, agentes activos y su nivel) queda en la configuración; todo lo demás es lo del perfil elegido.
- **CA-001-03** Las plantillas piden niveles de modelo neutrales, no modelos de un proveedor concreto.
- **CA-001-04** Los agentes que la plantilla activa quedan instalados.
- **CA-001-05** Si el proyecto ya tenía configuración, se conserva lo que la plantilla no define.

## 4. Límites conocidos

La combinación es por secciones y claves de la configuración tal como se escribe en los ejemplos; no es un intérprete completo del formato. En una configuración propia con otra forma de escritura, la plantilla puede sustituir una sección entera.

## 5. Fuera de alcance

Los niveles de exigencia (presets); cambiar qué contiene la especificación o la representación inicial de cada plantilla.
