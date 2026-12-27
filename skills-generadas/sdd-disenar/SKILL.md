---
name: sdd-disenar
description: "Fase de diseño de Fragua. Orquesta el departamento de diseño (entrevista → flujos → director-de-arte → critico-visual → presentar → disenador-de-producto → redactor-de-interfaz → DESIGN.md). Parte de .sdd/ir.json o, sin él, de la idea escrita en .sdd/idea.md."
allowed-tools: Read Write Bash Agent
metadata:
  forge-comando: "sdd.diseñar"
---

# /sdd.diseñar — Diseño de Producto

**Uso:**
```
/sdd.diseñar
/sdd.diseñar confirmar
/sdd.diseñar cambiar-direccion
/sdd.diseñar critica
/sdd.diseñar microtexto
/sdd.diseñar --brief <archivo> --direcciones 1|3
```

---

## PASO 1 — Verificar de dónde partimos

```bash
if [ ! -f ".sdd/ir.json" ]; then
  if [ -f ".sdd/idea.md" ] || [ -f ".sdd/diseno/brief.md" ]; then
    echo "Sin IR: se diseña a partir de .sdd/idea.md y del brief. Sigue con el departamento."
  else
    echo "Todavía no hay idea escrita: pídela en una frase, guárdala en .sdd/idea.md y sigue."
  fi
  exit 0
fi

cat .sdd/ir.json | node -e "
  const ir = JSON.parse(require('fs').readFileSync('/dev/stdin', 'utf8'));
  console.log('Producto:', ir.product.name);
  console.log('Tipo:', ir.product.type);
"

# Routing condicional por confidence del IR
CONFIDENCE=$(node -e "try{const ir=JSON.parse(require('fs').readFileSync('.sdd/ir.json','utf8'));console.log(ir.confidence??'0')}catch{console.log('0')}" 2>/dev/null || echo "0")
if awk "BEGIN {exit !($CONFIDENCE < 0.7)}"; then
  echo "⚠️  Confianza baja en el IR (confidence=$CONFIDENCE < 0.7)."
  echo ""
  echo "Antes de diseñar necesito aclararte algunas ambigüedades del IR:"
  node -e "
    try {
      const ir = JSON.parse(require('fs').readFileSync('.sdd/ir.json','utf8'));
      const ambig = ir.ambiguities ?? [];
      const qfu   = ir.questions_for_user ?? [];
      const puntos = [...ambig, ...qfu].slice(0, 5);
      if (puntos.length > 0) {
        puntos.forEach((p, i) => console.log('  ' + (i+1) + '. ' + p));
      } else {
        console.log('  (El IR no especifica ambigüedades — revisa raw_input)');
      }
    } catch(e) { console.log('  (No se pudo leer el IR)'); }
  " 2>/dev/null
  echo ""
  echo "Por favor responde estas preguntas y luego vuelve a ejecutar /sdd.diseñar"
  echo "O si quieres continuar de todas formas: /sdd.diseñar --forzar"
  # Salir aquí si no se pasó --forzar
  if [[ "$*" != *"--forzar"* ]]; then
    exit 0
  fi
  echo "Continuando con --forzar a pesar de la confianza baja..."
elif awk "BEGIN {exit !($CONFIDENCE >= 0.85)}"; then
  echo "✅ Confianza alta ($CONFIDENCE). Avanzo directo al diseño sin preguntas adicionales."
else
  echo "ℹ️  Confianza media ($CONFIDENCE). Diseñaré con las asunciones actuales del IR."
fi
```

Si ya hay un `product-design.json`, pregunta:

```
Ya tienes un diseño para [product.name].
¿Qué quieres hacer?
  1) Ver el diseño actual → /sdd.diseñar ver
  2) Rediseñar (conservar el IR) → /sdd.diseñar rediseñar
  3) Seguir con la especificación → /sdd.especificar
```

---

## Departamento de diseño (orden)

Si el producto va sin pantalla, haz solo los flujos (PASO 3) y termina ahí.

Cada paso lo hace un agente o una skill distinta y deja su archivo en `.sdd/diseno/`. **Quien crea no revisa.** Anfitrión sin agentes aparte: el modelo principal hace los papeles en este orden, cada uno con su skill, y la crítica en un turno nuevo con contexto limpio (`modo: mismo-modelo-sin-agente-aparte` en `critica.md`).

Coste: unas 6–8 llamadas de diseño por proyecto (2 de nivel alto para direcciones y crítica por ronda). Dilo en una frase antes de empezar.

| # | Quién | Deja |
|---|---|---|
| 2 | skill `entrevista-de-diseno` (+ `referencias-visuales`, `marca-desde-cero`) | `brief.md`, `referencias.md` |
| 3 | skill `diagramas` | `flujos.md` |
| 4 | agente `director-de-arte` (skill `direccion-de-arte`) | `direcciones/{a,b,c}.md` y `.html` |
| 5 | agente `critico-visual` (skill `critica-con-ojo-externo`) | `critica.md` |
| 6 | skill `presentar-diseno`: elegir y prueba de 5 segundos | `index.html`, `decision.md` |
| 6b | agente `disenador-de-producto` (skill `wireframe-mvp`) | `pantallas.md`, `pantallas/*.html` |
| 6c | agente `redactor-de-interfaz` (skill `microtexto`) | `microtexto.md` |
| 6d | agente `critico-visual` y skill `presentar-diseno` otra vez | `critica.md`, `index.html` |
| 6e | skill `design-md` | `DESIGN.md` en la raíz |

---

## PASO 2 — Entrevista y referencias

Si no existe `.sdd/diseno/brief.md`, usa la skill `entrevista-de-diseno`. En la ruta fácil, tres preguntas (P2, P5, P8). Si la persona manda pantallazos o enlaces, la skill `referencias-visuales` (no se guarda la imagen). Si no tiene marca o trae colores propios, la skill `marca-desde-cero`.

Ruta técnica: `/sdd.diseñar --brief <archivo>` usa ese brief (formulario técnico) y salta las preguntas. Si el proyecto ya trae un `DESIGN.md` válido, `--direcciones 1` hace una sola dirección.

## PASO 3 — Flujos

Con la skill `diagramas`, escribe `.sdd/diseno/flujos.md`: un flujo por tarea, cuatro finales (éxito, error, vacío, cancelación o «no-aplica»), cada uno con su criterio, y su versión en texto. Pregunta: «Este es el camino que seguirá quien use tu app. ¿Falta o sobra algún paso?».

## PASO 4 — Direcciones y crítica externa

Activa el agente `architecture-designer` en paralelo si aún no hay stack (lee `.sdd/ir.json`, o `.sdd/idea.md` si no hay, y añade `architecture` a `.sdd/product-design.json`).

Activa el agente `director-de-arte`: tres direcciones (o una con `--direcciones 1`). Después, el agente `critico-visual`, que solo lee el brief y lo entregado. Si una dirección sale `rehacer`, el director la rehace una vez.

Comprobación sin modelo: «diseno comprobar direcciones» de la CLI fragua. **Si la orden no existe** en tu instalación (la prepara otro carril de Fragua), sigue la lista M1–M11 de la skill `direccion-de-arte` a mano y dilo en el resumen. Las bases de `{{raiz-paquete}}/design-systems/` son contraejemplos, no plantillas.

## PASO 5 — Presentar, elegir y 5 segundos

Con la skill `presentar-diseno`: monta `.sdd/diseno/index.html`, enseña las tres direcciones (y su gemelo en texto si no se pueden ver), la persona elige por letra o mezcla y se hace la prueba de los 5 segundos. Todo queda en `.sdd/diseno/decision.md`. No sigas sin la elección de la persona.

## PASO 6 — Pantallas, textos, segunda crítica y DESIGN.md

1. Agente `disenador-de-producto`: `pantallas.md` y un boceto por pantalla en `pantallas/` (skill `wireframe-mvp`), en gris, a 360 y 1280 px, con vacío y error. Guarda también el resumen en `.sdd/product-design.json` (pantallas y flujo) para el resto del ciclo.
2. Agente `redactor-de-interfaz`: `microtexto.md` (skill `microtexto`).
3. Agente `critico-visual` sobre pantallas y textos; luego `presentar-diseno` otra vez. Cambios siempre por sección + número + verbo; tras 3 rondas, avisa del coste.
4. Skill `design-md`: escribe `DESIGN.md` en la raíz con los tokens de la dirección elegida y valida con `fragua diseno comprobar todo` (o a mano si la orden no existe).
5. La mecánica de la skill `interfaz-base` (contraste, teclado, estados, movimiento reducido) se revisa aquí; lo que no se puede comprobar va a la sección «Lo que falta revisar» de `index.html`.

Subórdenes: `/sdd.diseñar critica` lanza solo el crítico; `/sdd.diseñar microtexto` solo el redactor.

---

## PASO 7 — Guardar y pedir confirmación

Muestra resumen final del diseño:

```
═══════════════════════════════════════════
📋 DISEÑO GENERADO — pendiente de tu confirmación
═══════════════════════════════════════════

Producto: [product.name]
Dirección visual: [design_direction]
Pantallas: [N] pantallas ([nombres P0, P1, P2])
Stack: [frontend] + [backend] + [database]
Diseño para revisar: .sdd/diseno/index.html (dirección elegida en .sdd/diseno/decision.md)
Comprobaciones: pasa [N] de [M] automáticas; [K] quedan para revisión humana

¿Das por bueno este diseño?
  /sdd.diseñar confirmar   → Sí, seguir adelante
  /sdd.diseñar ver         → Ver el diseño en detalle
```

Actualizar `.sdd/estado.json`:

```bash
node -e "
  const fs = require('fs');
  const estado = JSON.parse((fs.existsSync('.sdd/estado.json') && fs.readFileSync('.sdd/estado.json', 'utf8')) || '{}');
  estado.product_design_generado = true;
  estado.product_design_aprobado = false;
  estado.ultima_actualizacion = new Date().toISOString();
  // artefactos_sesion — stack_decidido (A6)
  if (!estado.artefactos_sesion) estado.artefactos_sesion = {};
  try {
    const pd = JSON.parse(fs.readFileSync('.sdd/product-design.json', 'utf8'));
    estado.artefactos_sesion.stack_decidido = pd.stack?.summary ?? pd.architecture?.stack ?? null;
  } catch {}
  fs.writeFileSync('.sdd/estado.json', JSON.stringify(estado, null, 2));
"
```

El diseño queda **pendiente**: generarlo no lo aprueba. Detente aquí y espera la respuesta de la persona.

---

## Sub-comandos

### `/sdd.diseñar ver`
Muestra el ProductDesign actual en formato legible (pantallas, stack, wireframe path).

### `/sdd.diseñar confirmar`
Solo cuando lo pide la persona: escribe esta orden o responde que sí a la pregunta del PASO 7. Nunca por iniciativa tuya ni porque un flujo automático quiera seguir. Es una confirmación dada en la conversación: no firma nada y no sustituye a `fragua aprobar spec`.

```bash
node -e "
  const fs = require('fs');
  if (!fs.existsSync('.sdd/product-design.json')) { console.error('No hay un diseño generado que confirmar.'); process.exit(1); }
  const estado = JSON.parse((fs.existsSync('.sdd/estado.json') && fs.readFileSync('.sdd/estado.json', 'utf8')) || '{}');
  estado.product_design_aprobado = true;
  estado.ultima_actualizacion = new Date().toISOString();
  fs.writeFileSync('.sdd/estado.json', JSON.stringify(estado, null, 2));
"
```

### `/sdd.diseñar cambiar-direccion`
Vuelve al PASO 4 (direcciones) sin borrar el brief ni los flujos. Las pantallas y textos se rehacen con la nueva dirección.

### `/sdd.diseñar critica`
Lanza solo el agente `critico-visual` sobre lo que haya en `.sdd/diseno/`.

### `/sdd.diseñar microtexto`
Lanza solo el agente `redactor-de-interfaz`.

### `/sdd.diseñar rediseñar`
Vuelve a empezar desde el PASO 2, conservando el IR. Lo anterior de `.sdd/diseno/` se mueve a `.sdd/diseno/anterior/`, no se borra.

---

## Archivos generados

```
.sdd/
  product-design.json              ← ProductDesign + ArchitectureDesign
  estado.json                      ← diseño generado; aprobado solo tras tu confirmación
  diseno/
    brief.md                ← entrevista (y referencias.md, sin imágenes)
    flujos.md               ← flujos Mermaid con su versión en texto
    direcciones/{a,b,c}.md  ← fichas de dirección (+ .html sin red)
    critica.md              ← crítica externa
    decision.md             ← elección de la persona y prueba de 5 segundos
    pantallas.md            ← pantallas, tareas y notas por elemento
    pantallas/*.html        ← bocetos en gris a 360 y 1280 px
    microtexto.md           ← textos de la interfaz
    index.html              ← página para enseñar (6 secciones)
DESIGN.md                   ← tokens, pares de contraste y voz (raíz del proyecto)
```

Los proyectos de la beta con `.sdd/diseño/wireframe-pantalla-principal.html` se siguen leyendo; no se borran.

---

## Integración con el pipeline

Después de `/sdd.diseñar`:

```
/sdd.especificar → criterios comprobables; los de pantalla citan su boceto
/sdd.planificar  → plan; luego /sdd.tareas, y la firma única antes de construir
/sdd.exportar    → Exportar bundle del proyecto
/sdd.estado      → Ver estado del proyecto
```

---

## SIGUIENTE PASO SUGERIDO

📋 Diseño generado, pendiente de tu confirmación.

¿Lo das por bueno?
- **`sí`** → ejecuto `/sdd.diseñar confirmar` y sigo con `/sdd.especificar`
- **`no`** → me detengo para que revises el diseño primero
- **`[instrucción]`** → ajusto el diseño y vuelvo a preguntarte
