---
name: cache-audit
description: "Audita las instrucciones de tus agentes para encontrar bloques estables que se pueden cachear y los tres patrones que invalidan la caché en silencio (fechas dinámicas, identificadores únicos, contenido que cambia). Úsala cuando quieras bajar el coste de tokens de entrada o entender por qué la caché de prompts no se aprovecha."
compatibility: "Diseñada para Claude Code y la caché de prompts de Anthropic (prefijo estable): audita la carpeta de agentes de Claude Code. En otras herramientas o proveedores sirve de guía; su efecto en ellos no está verificado. Localiza los agentes del paquete con la CLI fragua."
allowed-tools: Read Bash
metadata:
  fragua-nivel: "economico"
---

# Skill: Cache Audit

> **Es una guía para el modelo, no un control.** La caché de las llamadas del ciclo la marca el proveedor del motor; esta skill solo revisa texto y sus resultados no la cambian.

Resumen: los proveedores que ofrecen caché de prompts cobran menos por la parte del prompt que no cambia entre invocaciones (el prefijo estable). Esta skill busca en los archivos de los agentes tres patrones que rompen ese prefijo sin que nadie se dé cuenta y propone cómo arreglarlos. Solo audita: no modifica nada. La semántica concreta de la caché que se asume, y dónde están los agentes en la herramienta para la que se diseñó, están en [`references/en-claude-code.md`](references/en-claude-code.md). No hay un equivalente confirmado en otras herramientas.

## Propósito

Tres patrones comunes invalidan la caché silenciosamente: el proveedor vuelve a cobrar el precio completo y nadie lo nota. La skill los detecta en los archivos de agentes del proyecto y produce recomendaciones concretas.

## Lo que lees

Define dónde están los agentes. Por omisión, los del paquete; añade la carpeta de agentes de tu herramienta si la tiene instalada (ver [`references/en-claude-code.md`](references/en-claude-code.md)):

```bash
AGENTES="$(fragua ruta-paquete)/agents/*.md"          # añade aquí la carpeta de agentes de tu herramienta
ls $(fragua ruta-paquete)/agents/ 2>/dev/null | head -20

for f in $AGENTES; do
  [ -f "$f" ] || continue
  echo "=== AGENTE: $f ==="
  cat "$f"
  echo "---"
done
```

## Los 3 invalidadores de caché

### Invalidador 1: fechas dinámicas en el prompt de sistema

Una fecha que cambia en cada sesión rompe la caché de todo el bloque que la contiene y de los siguientes.

```bash
grep -n "\b[0-9]\{4\}-[0-9]\{2\}-[0-9]\{2\}\b" $AGENTES 2>/dev/null
```

**Severidad:** ALTA; invalida la caché en cada sesión nueva (cada día).

**Arreglo:** mover la fecha al final del prompt, en un bloque marcado como dinámico y separado del estable, o quitarla si no hace falta.

### Invalidador 2: UUID o identificadores únicos por sesión

Hashes o identificadores generados en cada invocación invalidan el bloque donde aparecen.

```bash
grep -nE "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}" $AGENTES 2>/dev/null
```

**Severidad:** ALTA; invalida en cada invocación.

**Arreglo:** sacar el identificador del bloque estable. Si el agente lo necesita, pásalo como variable de entorno o como argumento de la invocación, no dentro del prompt de sistema fijo.

### Invalidador 3: contenido JSONL o registro embebido directamente

Si el prompt de sistema incluye el contenido de `consumo.jsonl` u otro archivo que cambia a menudo, el bloque se invalida en cada escritura del hook.

```bash
grep -n "consumo\.jsonl\|\.jsonl\|\"ts\":\|\"agente\":\|\"bytes\":" $AGENTES 2>/dev/null
```

**Severidad:** MEDIA; invalida con cada invocación de agente.

**Arreglo:** en vez de embeber el JSONL en el prompt, haz que el agente lo lea con su herramienta de lectura cuando necesite esa información.

## Análisis de ratio estable/dinámico

Para cada archivo de agente, calcula qué parte del texto es estable:

```bash
node -e "
const fs = require('fs');
const archivos = process.argv.slice(1);

for (const f of archivos) {
  if (!fs.existsSync(f)) continue;
  const lineas = fs.readFileSync(f, 'utf8').split('\n');
  const total = lineas.length;
  // Líneas sospechosas de ser dinámicas
  const dinamicas = lineas.filter(l =>
    /\d{4}-\d{2}-\d{2}/.test(l) ||           // fechas
    /[0-9a-f]{8}-[0-9a-f]{4}/.test(l) ||     // UUID
    /\"ts\":/.test(l) ||                       // JSONL
    /consumo\.jsonl/.test(l)
  ).length;
  const pct_estatico = Math.round((1 - dinamicas/total) * 100);
  console.log(f + ': ' + pct_estatico + '% estático (' + dinamicas + '/' + total + ' líneas dinámicas)');
}
" $AGENTES 2>/dev/null || echo "node no disponible"
```

## Output que produces

```
CACHE AUDIT — Oportunidades de caché

AGENTE              | % ESTÁTICO | INVALIDADORES | SEVERIDAD
arquitecto          | 98%        | Ninguno       | OK
{agente con problema} | 72%      | Fecha L34     | MEDIO
{agente con problema} | 45%      | UUID L12, L67 | ALTO

HALLAZGOS CONCRETOS
- {agente}.md:12 — UUID detectado en bloque estable. Arreglo: moverlo a un argumento de la invocación o a una variable de entorno.
- {agente}.md:34 — Fecha en el prompt de sistema. Arreglo: moverla al final del prompt, en un bloque dinámico separado.

AHORRO POTENCIAL
Los agentes con más del 90 % de contenido estático son candidatos a aprovechar la caché: la primera invocación la escribe y las siguientes pagan una fracción del coste de entrada. Para aprovecharla, separa el prompt en un bloque estable (primero) y uno dinámico (al final). Cómo se marca el bloque estable depende del proveedor y de la herramienta: ver `references/en-claude-code.md`.
```

## Cuándo usar esta skill

- Antes de `/sdd.implementar` en proyectos con más de 5 tareas (sesiones largas: más valor de la caché).
- Cuando `/sdd.estado consumo` informa de más de 1 MB de bytes escritos (la sesión es larga).
- Cuando un agente tarda más de lo esperado en responder (la caché podría no estar activa).
- Desde `/sdd.optimizar tokens` (se ejecuta como parte del ciclo).

## Notas

- La caché de prompts la gestiona el proveedor: no requiere cambios en el código del hook.
- Lo que sí requiere intervención manual son los invalidadores: un UUID en la línea 1 del prompt impide cachear todo lo que sigue.
- Esta skill audita; no modifica archivos. Los arreglos los aplica la persona (o un agente dedicado con permiso de edición).
