---
name: sdd-compliance
description: "Instrucciones al modelo para redactar un diagnóstico orientativo frente a GDPR, SOC2, ISO 27001 o HIPAA y señalar posibles huecos. No certifica ni garantiza cumplimiento y no es asesoría legal: lo confirma una persona cualificada."
allowed-tools: Read Bash
metadata:
  forge-comando: "sdd.compliance"
---

# /sdd.compliance — Diagnóstico orientativo de cumplimiento

> **Esto son instrucciones al modelo, no una garantía.** El resultado es la opinión de un modelo sobre los archivos que leyó: puede omitir huecos o inventarlos. No certifica nada y no es asesoría legal.

## Descripción

Redactas un diagnóstico orientativo del proyecto frente a GDPR, SOC2, ISO 27001 o HIPAA a partir de lo que puedas leer en sus archivos. Señalas posibles huecos, propones un nivel de riesgo y recomiendas acciones.

---

## Uso

```bash
/sdd.compliance
```

Sin opciones: genera reporte completo (todas las regulaciones activas).

### Opciones

```bash
/sdd.compliance --framework=gdpr              # Solo GDPR
/sdd.compliance --framework=soc2              # Solo SOC2
/sdd.compliance --framework=iso27001          # Solo ISO 27001
/sdd.compliance --framework=hipaa             # Solo HIPAA
/sdd.compliance --output=json                 # Salida en JSON (para leerla con otra herramienta)
/sdd.compliance --strict                      # Reporta warnings como errores
```

---

## PASO 1: Detectar Configuración Actual

El comando comienza leyendo la configuración de tu proyecto:

### Busca en `sdd.config.yaml`:

```yaml
preset: enterprise                    # ← lean / startup / enterprise
compliance:
  enabled: true                       # ← ¿Está habilitado compliance?
  frameworks:
    - gdpr
    - soc2
    - iso27001
security:
  agente_seguridad: true             # ← ¿Está activo agente de seguridad?
  deteccion_pii: true                # ← ¿Detecta datos personales?
  encryption: aes-256                # ← Algoritmo configurado
  autenticacion: oauth2              # ← Método de autenticación
```

**Salida**:
```
✅ Configuración detectada:
   Preset: enterprise
   Frameworks activos: GDPR, SOC2, ISO 27001
   Agente de seguridad: ACTIVADO
```

### Lee la Constitución de seguridad

El comando analiza qué restricciones están configuradas en el proyecto:

```
✅ Constitución de seguridad:
   - Encriptación AES-256 de datos en reposo
   - OAuth2 para autenticación
   - Logging obligatorio de cambios sensibles
   - Detección de PII automatizada
```

### Verifica Agentes activos

```
✅ Agentes especializados:
   ✓ seguridad (revisa vulnerabilidades)
   ✓ documentador (escribe documentación)
```

---

## PASO 2: Generar Reporte de Compliance

El comando evalúa cada regulación activa contra el estado actual del proyecto.

### Formato: Tabla de Cumplimiento

```
┌─────────────────────────────────────────────────────────────────┐
│ REGULACIÓN: GDPR (EU - Protección de Datos)                     │
├────────────────────┬────────┬──────────┬──────────┬─────────────┤
│ Requerimiento      │ Estado │ Evidencia│ Riesgo   │ Acción      │
├────────────────────┼────────┼──────────┼──────────┼─────────────┤
│ 1. Especificación  │ indicio│ spec.md  │ sin dato │ Confirmar   │
│    clara de datos  │        │ 2.5 KB   │          │             │
│    personales      │        │          │          │             │
├────────────────────┼────────┼──────────┼──────────┼─────────────┤
│ 2. Protección de   │ indicio│ Agente   │ sin dato │ Confirmar   │
│    PII            │        │ detecta  │          │             │
│                   │        │ en-code  │          │             │
├────────────────────┼────────┼──────────┼──────────┼─────────────┤
│ 3. Auditoría de    │ indicio│ .sdd/    │ sin dato │ Confirmar   │
│    acceso          │        │ cambios/ │          │             │
│                   │        │ 45 items │          │             │
├────────────────────┼────────┼──────────┼──────────┼─────────────┤
│ 4. Encriptación    │   ⚠️   │ En       │ MEDIO    │ Ejecutar    │
│    de datos en     │        │ tránsito │          │ la spec     │
│    tránsito        │        │ OK, en   │          │ y mencionar │
│                   │        │ reposo?  │          │'data at rest│
├────────────────────┼────────┼──────────┼──────────┼─────────────┤
│ 5. Data            │   ⚠️   │ Política │ MEDIO    │ Agregar     │
│    Retention       │        │ no       │          │ a spec      │
│    Policy          │        │ definida │          │ "Datos se   │
│                   │        │          │          │ retienen N  │
│                   │        │          │          │ días"       │
└────────────────────┴────────┴──────────┴──────────┴─────────────┘
```

> **Tabla ilustrativa: no verifica ninguna norma.** Las cifras, los nombres de archivo y los niveles de riesgo son inventados para el ejemplo. «indicio» significa que el modelo vio algo en un archivo que podría estar relacionado con el requisito; no significa que se cumpla, y el riesgo queda «sin dato» hasta que lo evalúe quien responda de la norma.

### Leyenda de Estados

| Estado | Significado | Acción |
|--------|-------------|--------|
| indicio | Hay indicios en los archivos leídos (no es un resultado) | Confírmalo con quien responda de la norma |
| ⚠️ | Cumplimiento parcial / Gap menor | Ejecución de comando recomendado |
| ❌ | No cumple — riesgo alto | Detener cambios, ejecutar acción inmediatamente |

### Leyenda de Riesgo

| Riesgo | Impacto | Urgencia |
|--------|---------|----------|
| **BAJO** | No hay exposición inmediata | Resolver en próximo sprint |
| **MEDIO** | Exposición si auditan ahora | Resolver esta semana |
| **ALTO** | Violación clara de regulación | Resolver hoy |

---

## PASO 3: Gaps Identificados y Acciones

Para cada gap, el comando te da:

1. **Descripción clara** del problema
2. **Comando específico** a ejecutar
3. **Tiempo estimado** para resolverlo

> **Los cuatro ejemplos de abajo son ilustrativos, no verificados contra la norma.** Los identificadores de hueco (`GDPR-H1`, `SOC2-H1`…) son etiquetas de este informe, no números de control ni artículos. No cites un número de control, un artículo ni una exigencia concreta de una norma si no la has leído en su texto: di «no verificado contra la norma».

### Ejemplo 1: GDPR — Falta definir data retention policy

```
Gap GDPR-H1: Data Retention Policy no documentada
(ejemplo ilustrativo, no verificado contra la norma)

Estado: ⚠️ Riesgo MEDIO
Regulación: GDPR - conservación de los datos personales
            (artículo sin citar: no verificado contra la norma)

Problema: Tu especificación menciona que almacenas emails de usuarios
          pero no dice por cuánto tiempo.

Acción:
  1. Ejecuta: /sdd.especificar
  2. Selecciona: "Actualizar especificación existente"
  3. Agrega: "Los datos de usuario se retienen 12 meses tras
     inactividad, luego se eliminan automáticamente"
  4. El agente de seguridad validará la política

Tiempo estimado: 5 minutos
```

### Ejemplo 2: SOC2 — Logging incompleto

```
Gap SOC2-H1: Audit logging insuficiente
(ejemplo ilustrativo, no verificado contra la norma)

Estado: ⚠️ Riesgo ALTO
Regulación: SOC2 - registro de cambios (quién, qué, cuándo, dónde)
            (criterio sin citar: no verificado contra la norma)

Problema: Tu proyecto logguea cambios de código pero no cambios de
          permisos ni acceso a bases de datos sensibles.

Acción:
  1. Ejecuta: /sdd.especificar cambios-de-permisos
  2. Declara qué permisos son "sensibles" (admin, finance, etc)
  3. Pide en la especificación que esos cambios queden registrados
  4. Verifica: /sdd.compliance --framework=soc2

Tiempo estimado: 15 minutos
```

### Ejemplo 3: ISO 27001 — Control de acceso débil

```
Gap ISO27001-H1: Acceso sin restricción por rol
(ejemplo ilustrativo, no verificado contra la norma)

Estado: ❌ Riesgo ALTO
Regulación: ISO 27001 - separación de funciones
            (control sin citar: no verificado contra la norma)

Problema: Tu config permite que un usuario apruebe y ejecute su propio
          cambio. Conviene que quien autoriza un cambio no sea quien
          lo ejecuta.

Acción:
  1. Edita: sdd.config.yaml
  2. Agraga en [security]:
     segregation_of_duties: true
     reviewer_must_differ_from_author: true
  3. Ejecuta: /sdd.implementar
  4. Verifica: /sdd.compliance --framework=iso27001

Tiempo estimado: 20 minutos
```

### Ejemplo 4: HIPAA — MFA no obligatorio

```
Gap HIPAA-H1: Autenticación multi-factor no obligatoria
(ejemplo ilustrativo, no verificado contra la norma)

Estado: ❌ Riesgo CRÍTICO
Regulación: HIPAA - acceso a PHI (Protected Health Info)
            (exigencia sin citar: no verificado contra la norma)

Problema: Tu config tiene autenticación OAuth2 pero MFA es opcional.
          Que la norma lo exija lo confirma una persona cualificada.

Acción:
  1. Edita: sdd.config.yaml
  2. Cambia:
     autenticacion: oauth2
     mfa: optional
     ↓↓↓
     autenticacion: oauth2
     mfa: required
  3. Ejecuta: /sdd.implementar
  4. Verifica: /sdd.compliance --framework=hipaa --strict

Tiempo estimado: 25 minutos
```

---

## PASO 4: Recomendación Final

Al terminar, el comando te da una recomendación estratégica:

### Escenario A: Preset enterprise, sin gaps

```
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

✅ SIN HUECOS EN LO REVISADO (no es una certificación)

Preset:     enterprise
Marcos revisados: GDPR, SOC2, ISO 27001, HIPAA (revisados, no conformes)
Agentes activos:  seguridad, documentador
Gaps:       0

Esto no significa que el proyecto cumpla la norma. Recomendación:

1. Ejecuta /sdd.implementar antes de cada release para verificar
   que los cambios mantienen compliance
2. Revisa /sdd.compliance mensualmente para detectar nuevos gaps
3. Si hay cambio de regulación (ej: expande a mercado EU), ejecuta
   /sdd.compliance --framework=gdpr

Antes de presentarlo a nadie, que lo revise una persona cualificada.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
```

### Escenario B: Preset startup, algunos gaps

```
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

⚠️ CUMPLIMIENTO PARCIAL

Preset:     startup
Frameworks: GDPR ⚠️ (2 gaps), SOC2 ❌ (4 gaps)
Gaps:       6 total
Riesgo:     MEDIO-ALTO

Tu proyecto puede lanzarse, pero si auditan hoy, encontrarán issues.

Recomendación:

Opción 1 (RÁPIDO - para MVP):
  - Resuelve los gaps ALTO (3 de 6)
  - Tiempo: 1-2 horas
  - Resultado: Reduce riesgo a MEDIO

Opción 2 (COMPLETO - antes de escalar):
  - Cambia preset: startup → enterprise en sdd.config.yaml
  - Ejecuta: /sdd.compliance
  - Resuelve todos los gaps
  - Tiempo: 4-6 horas
  - Resultado: Menos huecos que revisar con quien audite

Te recomiendo Opción 2 si:
  - Ya tienes datos de usuarios (no importa volumen)
  - Planeas levantar inversión
  - El cliente es empresa grande (fintech, healthcare)

Primeros pasos:
  sdd.config.yaml → cambiar preset a enterprise
  /sdd.compliance → ver gaps priorizados
  /sdd.implementar → ejecutar agente de seguridad

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
```

### Escenario C: Preset lean, sin compliance

```
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

❌ COMPLIANCE NO CONFIGURADO

Preset:     lean
Frameworks: ninguno habilitado
Agentes:    ninguno activo
Gaps:       N/A (compliance deshabilitado)

Tu proyecto no tiene compliance integrado. Esto es OK si:
  - Es solo para interno / demo
  - No toca datos de usuarios
  - No busca inversión ni clientes empresariales

Si en el futuro necesitas compliance, cambia a:

  sdd.config.yaml:
    preset: enterprise
    compliance:
      enabled: true

Luego ejecuta:
  /sdd.compliance

El agente te guiará automáticamente.

━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
```

---

## Integración continua

Este comando es una conversación con un modelo: no se puede ejecutar como un paso de un servidor de integración y su resultado cambia de una vez a otra. No lo uses para bloquear cambios. Lo que sí se puede imponer son comprobaciones deterministas: las pruebas con `fragua verificar` y las puertas de calidad que declare el proyecto.

---

## Forma de la salida en JSON

Con `--output=json`, usa estos campos y rellénalos solo con lo que hayas comprobado en el proyecto:

- `timestamp`, `preset`, `compliance_enabled`
- `frameworks[]`: `name`, `status` (`pass`, `partial` o `fail`), `score`, `requirements[]`
- `requirements[]`: `id`, `name`, `status`, `evidence` (archivo que lo demuestra, o `null`), `action`, `severity`
- `total_gaps`, `total_severity`, `next_action`

---

## Troubleshooting

### "Error: sdd.config.yaml not found"

```bash
# Verifica que estés en la raíz del proyecto
ls sdd.config.yaml

# Si no existe, inicializa Fragua en el proyecto y aplica el preset enterprise
fragua init
/sdd.configurar preset:enterprise
```

### "Error: .sdd/ directory is empty"

```bash
# El directorio .sdd/ debe existir con artefactos
# Genera al menos una especificación
/sdd.especificar "Sistema procesa datos de usuarios"

# Luego intenta de nuevo
/sdd.compliance
```

### "Gap reportado es falso positivo"

```bash
# Relee el hallazgo del informe: cita el requisito y el archivo que lo motivó
# Ajusta tu especificación o sdd.config.yaml según corresponda
# Si aún así es falso, anótalo (hallazgo, requisito y archivo) y abre una incidencia en el repositorio del proyecto
```

---

## Resumen rápido

| Comando | Para qué | Frecuencia |
|---------|----------|-----------|
| `/sdd.compliance` | Diagnóstico completo | Semanal o antes de release |
| `/sdd.compliance --framework=gdpr` | Solo GDPR | Cuando manejes datos EU |
| `/sdd.compliance --output=json --strict` | Salida estructurada, avisos como errores | Cuando la vaya a leer otra herramienta |
| `/sdd.compliance --framework=hipaa` | Solo HIPAA | Si es healthcare |

**Prioridad**: Resuelve gaps ALTO primero, luego MEDIO, BAJO al final.
