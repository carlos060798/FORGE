---
name: sdd-exportar
description: "Exporta un paquete portable del proyecto. Según estado.json, genera {nombre}-forge-bundle/ con las piezas de Fragua usadas, el contexto de .sdd/ e INSTALL.md. No copia el código del proyecto."
allowed-tools: Read Write Bash
metadata:
  forge-comando: "sdd.exportar"
---

# /sdd.exportar — Exportar Bundle

**Uso:**
```
/sdd.exportar
/sdd.exportar --completo     ← incluye todos los comandos, skills, agentes y sistemas de diseño de Fragua
```

El paquete lleva la metodología y el contexto del proyecto (`.sdd/`), **no el código**: si la persona quiere compartir también el código, díselo y que lo comparta aparte.

---

## PASO 1 — Detectar qué se usó

```bash
node -e "
  const fs = require('fs');

  // Leer estado
  const estado = JSON.parse(fs.existsSync('.sdd/estado.json')
    ? fs.readFileSync('.sdd/estado.json', 'utf8') : '{}');

  const usados = {
    ir: !!estado.ir_generado,
    product_design: !!estado.product_design_generado,
    design_direction: estado.design_direction || null,
    tiene_wireframe: fs.existsSync('.sdd/diseño/wireframe-pantalla-principal.html'),
    tiene_spec: !!(estado.spec_activa ?? estado.especificacion_activa),
    tiene_plan: !!estado.plan_activo,
    pipeline_completado: estado.pipeline_step === 'done',
  };

  console.log(JSON.stringify(usados, null, 2));
"
```

---

## PASO 2 — Qué entra en el paquete

Los archivos de Fragua se toman del paquete instalado (su raíz la da la CLI) y van bajo `fragua/`, salvo las reglas de diseño y los sistemas de diseño.

| Cuándo | Qué |
|---|---|
| Siempre | los comandos `sdd` y `sdd.interpretar`, las skills `descubrir-idea` e `interpretar-idea`, `core/ir.types.js`, `.sdd/ir.json`, `.sdd/estado.json` sin claves e `INSTALL.md` |
| Si hubo diseño | el comando `sdd.diseñar`, las skills `elegir-direccion`, `wireframe-mvp` y `critica-diseno`, los agentes `product-designer` y `architecture-designer`, las reglas anti-AI-slop, el sistema de diseño elegido, `.sdd/product-design.json` y `.sdd/diseño/` |
| Si hay spec activa o el flujo terminó | los comandos `sdd.construir` y `sdd.exportar`, `core/ir-to-spec-mapper.js`, `core/project-memory.js` y `.sdd/spec-draft.json` si existe |
| Con `--completo` | además, todos los comandos, skills, agentes, `craft/` y `design-systems/` |

Nunca entran `.sdd/forge.config.json`, `.env*`, `.git/` ni `node_modules/`.

---

## PASO 3 — Crear el bundle

Si la persona pidió `--completo`, añade `FRAGUA_EXPORTAR_COMPLETO=1` delante de la orden. Si en el PASO 1 salió `tiene_spec` o `pipeline_completado` a `true`, añade también `FRAGUA_EXPORTAR_CONSTRUCCION=1`. (El programa de este paso no lee la etapa del estado: así el guardián, que no deja que un programa que escribe nombre los campos de aprobación, no lo detiene; la etapa la lee el PASO 1, que no escribe nada.) Si el bloque sale con un código distinto de 0, **no hay paquete nuevo**: muestra el motivo tal cual y no anuncies que se exportó.

```bash
FRAGUA_RAIZ="{{raiz-paquete}}" node - <<'EXPORTAR'
const fs = require('fs');
const path = require('path');

const fallar = (motivo) => { console.error('Error: ' + motivo); process.exit(1); };
const leerJson = (f) => { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch (e) { return fallar(f + ' no se puede leer: ' + e.message); } };

const raiz = (process.env.FRAGUA_RAIZ || '').trim();
if (!raiz || !fs.existsSync(path.join(raiz, 'commands'))) fallar('no encuentro el paquete de Fragua (raíz: «' + raiz + '»). Comprueba que la CLI está instalada con: fragua ruta-paquete');
if (!fs.existsSync('.sdd/ir.json')) fallar('no hay .sdd/ir.json: primero hay que interpretar la idea.');
const ir = leerJson('.sdd/ir.json');
// Solo letras, números y guiones: el nombre del producto no puede llevar el resultado fuera del proyecto
const nombre = String(ir?.product?.name ?? '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '').slice(0, 60);
if (!nombre) fallar('.sdd/ir.json no tiene un product.name utilizable');
const estado = fs.existsSync('.sdd/estado.json') ? leerJson('.sdd/estado.json') : {};
const completo = process.env.FRAGUA_EXPORTAR_COMPLETO === '1';

/** destino dentro del paquete → archivo de origen */
const plan = new Map();
const faltan = [];
function anadir(origen, destino) {
  if (!fs.existsSync(origen)) { faltan.push(origen); return; }
  const info = fs.lstatSync(origen);
  if (info.isSymbolicLink()) fallar('es un enlace y no se copia: ' + origen);
  if (info.isDirectory()) { for (const n of fs.readdirSync(origen)) anadir(path.join(origen, n), destino + '/' + n); return; }
  plan.set(destino, origen);
}
const delPaquete = (...rutas) => rutas.forEach((r) => anadir(path.join(raiz, r), /^(craft|design-systems)(\/|$)/.test(r) ? r : 'fragua/' + r));
const delProyecto = (r) => anadir(r, r);

delPaquete('commands/sdd.md', 'commands/sdd.interpretar.md', 'skills/descubrir-idea', 'skills/interpretar-idea', 'core/ir.types.js');
delProyecto('.sdd/ir.json');

const hayDiseno = Boolean(estado.product_design_generado) && fs.existsSync('.sdd/product-design.json');
if (hayDiseno) {
  const direccion = String(estado.design_direction || 'neutral-modern');
  if (!/^[a-z0-9-]+$/.test(direccion)) fallar('design_direction no válida en el estado: ' + direccion);
  delPaquete('commands/sdd.diseñar.md', 'skills/elegir-direccion', 'skills/wireframe-mvp', 'skills/critica-diseno',
    'agents/product-designer.md', 'agents/architecture-designer.md', 'craft/anti-ai-slop.md', 'design-systems/' + direccion + '/DESIGN.md', 'design-systems/' + direccion);
  delProyecto('.sdd/product-design.json');
  if (fs.existsSync('.sdd/diseño')) delProyecto('.sdd/diseño');
}

if (process.env.FRAGUA_EXPORTAR_CONSTRUCCION === '1') {
  delPaquete('commands/sdd.construir.md', 'commands/sdd.exportar.md', 'core/ir-to-spec-mapper.js', 'core/project-memory.js');
  if (fs.existsSync('.sdd/spec-draft.json')) delProyecto('.sdd/spec-draft.json');
}

if (completo) delPaquete('commands', 'skills', 'agents', 'craft', 'design-systems');

// Se comprueba TODO antes de tocar nada: si falta algo, no hay paquete a medias ni se borra el anterior
if (faltan.length) fallar('faltan archivos que debían ir en el paquete; no se ha creado ni cambiado nada:\n  ' + [...new Set(faltan)].join('\n  '));

const BUNDLE = nombre + '-forge-bundle';
if (fs.existsSync(BUNDLE)) {
  const anterior = path.join(BUNDLE, 'INSTALL.md');
  if (!fs.existsSync(anterior) || !fs.readFileSync(anterior, 'utf8').includes('Forge Bundle')) fallar(BUNDLE + '/ ya existe y no parece un paquete exportado antes: muévelo o bórralo tú.');
}
const parcial = fs.mkdtempSync('.exportar-');

try {
  for (const [destino, origen] of plan) {
    fs.mkdirSync(path.dirname(path.join(parcial, destino)), { recursive: true });
    fs.copyFileSync(origen, path.join(parcial, destino));
  }
  const limpio = JSON.parse(JSON.stringify(estado, (clave, valor) => (/api_?key|access_?token|secret|password|credencial/i.test(clave) ? undefined : valor)));
  fs.mkdirSync(path.join(parcial, '.sdd'), { recursive: true });
  fs.writeFileSync(path.join(parcial, '.sdd', 'estado.json'), JSON.stringify(limpio, null, 2) + '\n');

  // La lista y la cifra salen de lo que de verdad hay en la carpeta
  const listar = (dir, base = '') => fs.readdirSync(path.join(dir, base), { withFileTypes: true })
    .flatMap((e) => (e.isDirectory() ? listar(dir, base + e.name + '/') : [base + e.name]));
  const incluidos = [...listar(parcial), 'INSTALL.md'].sort();
  const instrucciones = [
    '# ' + ir.product.name + ' — Forge Bundle',
    '',
    'Generado el ' + new Date().toISOString().slice(0, 10) + ' con Fragua. No incluye el código del proyecto.',
    '',
    '## Qué contiene',
    '',
    ...incluidos.map((f) => '- `' + f + '`'),
    '',
    '## Cómo usarlo',
    '',
    '1. Copia la carpeta `.sdd/` de este paquete a la raíz del proyecto de destino.',
    '2. Instala Fragua en ese proyecto: `fragua init --perfil completo`.',
    '3. La carpeta `fragua/` es una copia de consulta de las piezas usadas; no sustituye a la instalación.',
    '',
    fs.existsSync(path.join(parcial, '.sdd', 'diseño', 'wireframe-pantalla-principal.html'))
      ? 'El wireframe está en `.sdd/diseño/wireframe-pantalla-principal.html`: ábrelo en un navegador.'
      : '(Sin wireframe en este paquete)',
    '',
  ].join('\n');
  fs.writeFileSync(path.join(parcial, 'INSTALL.md'), instrucciones);

  fs.rmSync(BUNDLE, { recursive: true, force: true });
  fs.renameSync(parcial, BUNDLE);
  console.log('Bundle generado: ' + BUNDLE + '/');
  console.log('Archivos incluidos: ' + listar(BUNDLE).length);
} catch (e) {
  fs.rmSync(parcial, { recursive: true, force: true });
  fallar('no se pudo crear el paquete: ' + e.message);
}
EXPORTAR
```

---

## PASO 4 — Resumen para la persona

Solo si el PASO 3 salió con 0, y con las cifras que imprimió (no las estimes):

```
BUNDLE EXPORTADO

Producto: [product.name]
Carpeta: [nombre]-forge-bundle/
Archivos incluidos: [N]
Contenido: contexto en .sdd/, piezas de Fragua usadas e INSTALL.md (la lista exacta está en INSTALL.md)
No incluye: el código del proyecto
```

Si pide un archivo comprimido, comprime la carpeta con la herramienta de su sistema y comprueba que el archivo existe antes de decirlo.

---

## Notas de seguridad

- `.sdd/forge.config.json` (donde puede haber claves) **nunca** se copia.
- De `.sdd/estado.json` se quitan los campos con nombre de clave o credencial; no es una búsqueda de secretos: revisa el contenido antes de compartirlo.
- El paquete no contiene la conversación, solo archivos.
