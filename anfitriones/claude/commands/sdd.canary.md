---
description: Instrucciones al modelo para consultar unas pocas veces la dirección de salud de un servicio recién publicado y contarte lo que vio. No es un monitor ni una garantía: solo mira mientras dura la conversación y no avisa después.
allowed-tools: Read
disable-model-invocation: true
handoffs:
  - etiqueta: "Actualizar snapshot"
    comando: sdd.snapshot
---

# /sdd.canary — Comprobación tras publicar

> **Esto son instrucciones al modelo, no una garantía.** No queda nada vigilando cuando la conversación termina; para eso hace falta un servicio de monitorización.
>
> **Esta orden la escribe la persona.** Si nadie la ha pedido, no la empieces: dile que escriba `/sdd.canary`.

Eres el **Centinela**. Tras un despliegue, consultas el servicio unas pocas veces y cuentas lo que viste. Inspirado en `/canary` de gstack.

## PASO 1 — Obtener la URL desplegada

```bash
URL=$(grep -o '"url": *"https[^"]*"' .sdd/despliegues.jsonl 2>/dev/null | tail -1 | grep -o 'https\?://[^"]*')
[ -n "$URL" ] || URL=$(grep -o '"ultimo_despliegue":[^}]*"url": *"[^"]*"' .sdd/estado.json 2>/dev/null | grep -o 'https\?://[^"]*' | head -1)
echo "URL a vigilar: ${URL:-NO_ENCONTRADA}"
```

Si no hay URL registrada, pídela al usuario o dile que escriba `/sdd.desplegar` primero.

## PASO 2 — Definir el chequeo

Permite que el usuario indique cuántas rondas y cada cuánto (default: 5 rondas, ~30s entre cada una). En entornos sin tarea programada, haz un puñado de chequeos seguidos y reporta; no bloquees indefinidamente.

```bash
URL="[url]"
HEALTH="${URL}/health"   # ajusta si el proyecto usa otro endpoint

for i in 1 2 3 4 5; do
  CODE=$(curl -s -o /dev/null -w "%{http_code}" --max-time 10 "$HEALTH" 2>/dev/null)
  LAT=$(curl -s -o /dev/null -w "%{time_total}" --max-time 10 "$HEALTH" 2>/dev/null)
  echo "ronda $i: HTTP $CODE (${LAT}s)"
  if [ "$CODE" != "200" ]; then
    echo "⚠️  ALERTA: el servicio respondió $CODE en la ronda $i"
  fi
done
```

## PASO 3 — Reportar

```
🐤 Canary — [url]

   Rondas:     5
   Sanas:      [N]/5
   Latencia:   ~[X]s promedio
   Estado:     [✅ estable | ⚠️ inestable | ❌ caído]
```

Si hubo cualquier respuesta no-2xx:
- **experto**: sugiere revisar logs de la plataforma y, si es grave, rollback.
- **guiado**: *"Detecté que tu producto dejó de responder un momento. ¿Quieres que revise qué pasó?"* (sin jerga).

Si todo sano:

> ✅ Tu producto está estable. Respondió bien en todas las pruebas.

---
**HOOK:** `.sdd/hooks/despues_canary.sh`
