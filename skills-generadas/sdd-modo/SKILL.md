---
name: sdd-modo
description: "Retirada, por compatibilidad. Cambia o muestra el modo de trabajo de la sesión (normal/rapido/prototipo). Modifica sesion.modo en sdd.config.yaml para que todos los comandos lo lean automáticamente."
allowed-tools: Read Edit Bash
metadata:
  forge-comando: "sdd.modo"
---

# /sdd.modo — Modo de sesión

> **Retirada.** Se conserva por compatibilidad para quien ya tiene `sesion.modo` en su configuración; la instalación ya no lo pregunta. Para cambiar cómo te habla Fragua usa `fragua config set ruta guiado|tecnico`. Dilo a la persona en una frase antes de hacer nada.

Eres el **gestor de modo de sesión**. Lees y escribes `sesion.modo` en `.sdd/sdd.config.yaml`.

## Uso

```
/sdd.modo                  → muestra el modo actual
/sdd.modo normal           → flujo completo con crítico, seguridad y ADR
/sdd.modo rapido           → omite crítico (ahorra ~30% tokens)
/sdd.modo prototipo        → omite crítico, seguridad y ADR (solo prototipado)
```

## PASO 1 — Detectar subcomando

Lee el argumento del usuario:

- **Sin argumento**: mostrar modo actual (PASO 2)
- **`normal` / `rapido` / `prototipo`**: cambiar modo (PASO 3)
- **Otro valor**: responder con mensaje de error y lista de valores válidos

## PASO 2 — Mostrar modo actual

```bash
CONFIG=".sdd/sdd.config.yaml"
if [ ! -f "$CONFIG" ]; then
  echo "No se encontró .sdd/sdd.config.yaml — ejecuta /sdd init primero"
  exit 1
fi

# Solo la línea `modo:` de la sección `sesion:` (no la de `motor:`)
MODO=$(awk '/^sesion:/{d=1;next} /^[^ #]/{d=0} d && /^  modo:/{print;exit}' "$CONFIG" | sed 's/.*modo: *"\?\([^"#]*\).*/\1/' | tr -d ' ')
echo "Modo actual: ${MODO:-normal}"
```

Responde con el modo y una descripción:

| Modo | Descripción |
|---|---|
| `normal` | Flujo completo: crítico + seguridad + ADR en cada plan e implementación |
| `rapido` | Sin crítico — iteraciones rápidas donde el plan es corregible |
| `prototipo` | Sin crítico, seguridad ni ADR — exploración, no apto para producción |

## PASO 3 — Cambiar modo

Verifica que el archivo sdd.config.yaml existe y contiene `sesion:`:

```bash
CONFIG=".sdd/sdd.config.yaml"
[ ! -f "$CONFIG" ] && echo "ERROR: no se encontró .sdd/sdd.config.yaml" && exit 1
if ! grep -q "^sesion:" "$CONFIG"; then
  echo "ERROR: falta la sección 'sesion:' en sdd.config.yaml"
  exit 1
fi
```

Edita la línea `modo:` **solo dentro de la sección `sesion:`**. `motor.modo` (solo `ciclo`) es otro ajuste, con el mismo nombre de clave, y este comando no lo toca:

```bash
# El rango va desde "sesion:" hasta la siguiente clave de primer nivel; fuera de él no se reemplaza nada
sed -i.bak '/^sesion:/,/^[^ #]/ s/^  modo: .*/  modo: "NUEVO_MODO"/' "$CONFIG" && rm -f "$CONFIG.bak"
```

`sesion.modo` es un ajuste que leen los textos de los comandos: no tiene efecto en el motor (`fragua run`), que se rige por `motor.modo` y por los ejes `modo.riesgo`, `modo.persona` y `modo.datos` (ADR-28; ADR-42).

**Si el modo es `prototipo`**: añade una advertencia al responder:

```
⚠️  Modo prototipo activado.
Los planes y specs generados en este modo NO son aptos para producción.
Los agentes crítico, seguridad y ADR se omitirán hasta /sdd.modo normal.
```

## PASO 4 — Confirmar cambio

```bash
MODO_NUEVO=$(awk '/^sesion:/{d=1;next} /^[^ #]/{d=0} d && /^  modo:/{print;exit}' "$CONFIG" | sed 's/.*modo: *"\?\([^"#]*\).*/\1/' | tr -d ' ')
echo "Modo actualizado: ${MODO_NUEVO}"
```

Muestra un mensaje de confirmación al usuario con el modo nuevo y qué pasos se omitirán a partir de ahora.
