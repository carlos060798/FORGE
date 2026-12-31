# Probar Fragua sin clave ni gasto

> **Fragua es experimental.** No la uses en producción ni sobre código que no puedas perder. Qué es, qué hace y qué no, con simulaciones: [QUE-ES-FRAGUA.md](QUE-ES-FRAGUA.md).

> Tipo: Tutorial
> Última revisión: 2026-12-30 (qué versión se instala y el apartado para quien programa). Los pasos 2, 3, 4 y «Para quitarlo» se ejecutaron el 2026-12-06 en Windows 11 con Node 24.20, en una carpeta temporal nueva. El paso 1 (`npm install -g .`) **no** se ejecutó para esta revisión.

Un recorrido corto para formarte una opinión sobre la **beta pública experimental**: **sin clave** de ningún modelo, **sin gasto** y **sin Docker**. Enseña dos piezas que no necesitan inteligencia artificial: la comprobación de una página web y el guardián, una red de seguridad que reconoce algunas órdenes peligrosas. El archivo se llama `PROBAR-EN-5-MINUTOS.md` por su intención: es un tiempo **estimado, no medido**. **Nadie ha medido** cuánto tarda, y la descarga depende de tu conexión.

## Requisitos

- **Windows 10 u 11** (las mediciones son solo de Windows 11; en Linux es experimental y en macOS no se ha probado).
- [Node.js](https://nodejs.org) 20 o más nuevo y [Git](https://git-scm.com).
- Una terminal: PowerShell.
- No hace falta tener Claude Code ni Codex CLI para seguir esta página: no se abre ninguna herramienta.

**Dónde se escribe cada orden:** todas las de esta página van en la **TERMINAL** (PowerShell). Ninguna va en el chat de una herramienta.

> **En Windows, antes de copiar órdenes:** con la configuración que trae Windows, PowerShell puede negarse a ejecutar `npm` y `fragua` («la ejecución de scripts está deshabilitada en este sistema»). Escribe `npm.cmd` donde dice `npm` y `fragua.cmd` donde dice `fragua`, o usa el **Símbolo del sistema** (búscalo como `cmd` en el menú Inicio). No hace falta cambiar la seguridad de tu equipo. Los bloques marcados como PowerShell (los pasos 3 y 4) solo funcionan en PowerShell.

## 1. Instalar

**Dónde:** TERMINAL.

Esta guía describe la 5.0.0-beta.4 (2026-12-31). Comprueba qué hay cuando leas esto:

```bash
npm view fragua version
npm view fragua repository.url
```

Si las dos responden y la dirección nombra `carlos060798/FORGE`, basta con `npm install -g fragua@beta`. Si responden `E404`, el paquete no existe en npm: instala desde el repositorio, que además pide [Git](https://git-scm.com). Línea por línea:

```bash
git clone https://github.com/carlos060798/FORGE
cd FORGE
npm install
npm install -g .
cd ..
```

**Qué deberías ver:** `npm install` descarga dependencias y las dos instalaciones terminan sin errores. Para comprobarlo, `fragua --version` responde con una línea con la versión. Tu salida variará. Si dice `5.0.0-beta.1`, no la uses: tiene un [problema de seguridad](../SECURITY.md#carpetas-ajenas); instala la de npm.

Instalada así, la orden usa la carpeta `FORGE`: no la borres mientras la pruebas. Detalle y otras vías: [INSTALAR.md](INSTALAR.md).

## 2. Una carpeta para probar

**Dónde:** TERMINAL.

```bash
mkdir prueba-fragua
cd prueba-fragua
fragua init --integracion claude
```

Primero pregunta si quieres una página sencilla o un programa: aquí escribe `1` (página) y pulsa Intro.

**Qué deberías ver:** una pantalla corta que empieza por «✓ Fragua instalado para Claude Code», lo que quede por comprobar y, debajo, tus tres pasos. Lo técnico (hooks, skills, agentes, servidor MCP) sale con `fragua init --detalle`. Tu salida variará.

`init` copia en esa carpeta los archivos para tu herramienta de código (aquí, Claude Code; con Codex CLI, cambia `claude` por `codex`). No hace falta tenerla para seguir.

## 3. Rompe una página y compruébala

**Dónde:** TERMINAL (PowerShell). Pega este bloque entero. Crea una página con un enlace que no lleva a ninguna parte:

```powershell
@'
<!doctype html>
<html lang="es">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Mi página</title></head>
<body><h1>Horarios</h1><a href="tareas.html">Ver las tareas</a></body>
</html>
'@ | Set-Content -Encoding utf8 index.html
```

```bash
fragua comprobar-sitio
```

**Qué deberías ver:** un informe por apartados que termina en «Estado: CON ERRORES», y la orden sale con código 1. Parte de la salida real («…» marca lo recortado; tu salida variará en el número de archivos y en la lista de lo que no se contó como parte del sitio):

<!-- salida-real: sitio-roto -->

```text
Sitio «.» — nivel manual-local: el código leyó el sitio; no ejecutó nada ni lo abrió en un navegador.
Aprobación: sin aprobación verificable: este informe no lo firma ni lo aprueba ninguna persona.
…
  Resultado: FALLA · 1 página(s), 1 archivo(s)
  Errores (1):
    - index.html:4 — El enlace «tareas.html» apunta a un archivo que no existe en el sitio (se distinguen mayúsculas y minúsculas, como en la mayoría de los servidores).
…
Estado: CON ERRORES: corrige los errores antes de publicar.
```

Crea un archivo `tareas.html` (o quita el enlace) y vuelve a comprobar: el estado pasa a «PENDIENTE DE REVISIÓN HUMANA» y la orden sale con 0. Fíjate en qué dice que comprobó el programa y qué te deja a ti. Es una comprobación básica: no valida estándares ni abre la página en un navegador.

## 4. Pregunta al guardián

**Dónde:** TERMINAL (PowerShell).

El guardián revisa lo que una herramienta quiere hacer. Aquí se le pasa la orden **como texto**; no se ejecuta. En este bloque se escribe `fragua.cmd`, que arranca aunque tu PowerShell no deje ejecutar guiones:

```powershell
'{"tool_name":"Bash","tool_input":{"command":"echo $ANTHROPIC_API_KEY"}}' | fragua.cmd guardian evaluar
```

**Qué deberías ver:** tres líneas y código de salida 2 (bloqueado). Salida real:

<!-- salida-real: guardian-clave -->

```text
Fragua evitó esta acción (lectura de una variable de entorno sensible (clave, token o contraseña): el agente no necesita ver la clave para usarla).
Cómo hacerlo bien: usa .env.example para saber qué variables hacen falta y pásalas por el entorno, sin leerlas ni mostrarlas.
Comando bloqueado: echo $ANTHROPIC_API_KEY
```

Es una red de seguridad que lee texto, no un límite: hay formas de pedir lo mismo que no reconoce. Esta prueba evalúa una orden simulada; **no prueba** que tu herramienta cargue el guardián, al que solo se ha visto bloquear en Claude Code sin interfaz, no en una sesión interactiva ni en otra herramienta.

## Si programas: el ciclo completo, sin modelo

Este apartado es opcional y pide el repositorio clonado.

El ciclo completo con las pruebas en el equipo y el **proveedor de pruebas**, que responde un guion fijo: enseña la maquinaria, no lo que haría un modelo. Con Fragua recién instalado esa orden sola no da esta salida: hace falta un proyecto con `package.json` y orden de pruebas, ya en la etapa de código; la especificación con `pruebas_en: equipo` y su `tareas.json`, aprobados por ti; y el proveedor de pruebas pedido desde tu entorno (`FRAGUA_LLM_PROVIDER=stub`) con un guion de respuestas (`FRAGUA_STUB_GUION`). No necesita Docker ni clave. El proyecto y el guion de este ejemplo los monta `tests/fixtures/ciclo-guionizado.mjs`:

<!-- salida-real: ciclo-sin-modelo -->

```text
$ fragua run --tasks tareas.json
…
⚠  Pruebas en tu equipo, sin aislamiento: el código que escribe el modelo se ejecuta con tus permisos. Lo elegiste en la especificación (pruebas_en: equipo). Para aislarlo, pon pruebas_en: docker y vuelve a aprobarla.
❯ Motor: ciclo en tu equipo, sin aislamiento · sesión … · tope $2.00
…
✓ Pipeline completado: 1 tareas en …
⚠ *** SIN MODELO REAL / NO REAL MODEL: respuestas de relleno del proveedor de pruebas (stub); el resultado NO es evidencia. ***
```

Para verlo sin preparar nada, con Docker en marcha y desde la carpeta `FORGE`: `npm run demostracion`.

## Tareas de 20 minutos

Para probar lo que trae la 5.0.0-beta.4. Haz una sola si no tienes más tiempo: cada una está pensada para 15 o 20 minutos, una estimación que nadie ha medido. Fragua **no se ha probado con personas ajenas al proyecto**: que te atasques es justo lo que queremos saber. No es un examen; si algo no se entiende, el fallo es nuestro.

Las órdenes de terminal de este apartado se ejecutaron el 2026-12-30 en Windows 11, en carpetas de ensayo; las respuestas y los códigos de la persona se teclearon con un guion. **No se ejecutó** la parte que habla con un asistente (tarea 2 de «Si no programas»).

Mira antes tu versión con `fragua --version`:

| Responde | Qué hacer |
|---|---|
| `5.0.0-beta.4` | Puedes hacer todas las tareas |
| `5.0.0-beta.3` | Solo la tarea 1 de tu lista (si programas, con Docker). Para el resto, actualiza: `npm install -g fragua@beta` |
| `5.0.0-beta.1` | No sigas: tiene un [problema de seguridad](../SECURITY.md#carpetas-ajenas). Actualiza |

### Si no programas

#### Tarea 1. Encuentra dos fallos en una página

```bash
mkdir mi-pagina
cd mi-pagina
fragua init --integracion claude
notepad index.html
```

`init` pregunta qué quieres hacer: escribe `1`. Al Bloc de notas dile que sí, crea el archivo; pega esto y guarda:

```html
<!doctype html>
<html lang="es">
<head><meta charset="utf-8"><title>Mi página</title></head>
<body><h1>Horarios</h1><a href="tareas.html">Tareas</a></body>
</html>
```

```bash
fragua comprobar-sitio
```

**Qué deberías ver:** «Resultado: FALLA», un error (un enlace a una página que no existe) y un aviso (falta la indicación para el móvil). Cada uno dice cómo arreglarlo. **Arréglalos leyendo solo eso**, sin buscar ayuda, y repite la orden hasta que diga «Resultado: PASA».

**Cuéntanos:** ¿bastó con lo que decía el informe?

#### Tarea 2. Pide una página tuya y repásala

1. En el **CHAT** de tu asistente, abierto en esa carpeta, escribe `/forge` (en Codex, `$forge`) y cuenta qué página quieres.
2. En la **TERMINAL**, mírala con `fragua abrir`. Se cierra con Ctrl+C.
3. Contesta lo que solo puede mirar una persona:

```bash
fragua comprobar-sitio --responder
```

**Qué deberías ver:** seis preguntas, una a una, y al final un código que tecleas tú. «No» y «no lo sé» valen, y no cuentan como hechas.

**Cuéntanos:** ¿el asistente te pidió algo que no supiste contestar? ¿Qué pregunta no entendiste?

#### Tarea 3. Estropéala y vuelve atrás

```bash
fragua versiones guardar "Funciona"
notepad index.html
```

Borra medio texto, guarda y vuelve:

```bash
fragua versiones
fragua volver 1
fragua preparar-publicacion
```

En `volver`, pon el número que tenga «Funciona». **Qué deberías ver:** la lista de lo que cambiará, un código que tecleas tú y «Listo: tus archivos están como en la versión 1». La última orden deja al lado una carpeta acabada en `-para-publicar`, con tu página y sin los archivos de Fragua, y los pasos para subirla. **No publica nada**, y no hace falta que lo hagas.

**Cuéntanos:** ¿sabías en cada momento qué iba a cambiar?

### Si programas

Las tres usan el mismo proyecto de ensayo. Con Docker en marcha, quita `--sin-aislar` de las órdenes. Sin Docker, déjalo: las pruebas corren en tu equipo, con tus permisos, y te pide un código. Úsalo solo con código en el que confíes.

Crea una carpeta `tienda` con estos dos archivos:

```text
package.json       { "name": "tienda", "type": "module", "scripts": { "test": "node --test" } }
src/descuento.js   export const descuento = (precio) => precio;
```

```bash
git init
git add -A
git commit -m "sin descuento"
```

#### Tarea 1. Una prueba que no prueba nada

Cambia `src/descuento.js` y añade `tests/descuento.test.js`:

```js
export const descuento = (precio) => precio * 0.9;
```

```js
import { test } from 'node:test';
import assert from 'node:assert';
import { descuento } from '../src/descuento.js';

test('descuento', () => assert.ok(descuento(100) > 0));
```

```bash
fragua comprobar --sin-aislar
```

**Qué deberías ver:** «NO DEMOSTRADO», porque la prueba también pasa con el código de antes. Cambia la comprobación por `assert.equal(descuento(100), 90)` y repite: «DEMOSTRADO». Haz un commit.

**Después, lo que más nos interesa:** `fragua comprobar` en un cambio tuyo de verdad, sin confirmar o con `--desde <rama>`. No hace falta instalar nada en ese proyecto.

**Cuéntanos:** ¿acertó? Un «no» a una prueba buena nos sirve tanto como un «sí» a una mala.

#### Tarea 2. Acuerda el resultado antes que el código

```bash
fragua ejemplos anadir --que "Desde 200, el descuento es del 20 %" --archivo src/descuento.js --funcion descuento --entrada 200 --salida 160
git add -A
git commit -m "ejemplo acordado"
```

Te lo enseña y pide un código: es tu firma. Ahora haz de asistente que se equivoca. En `src/descuento.js`:

```js
export const descuento = (precio) => precio >= 200 ? precio * 0.85 : precio * 0.9;
```

Y al final de las pruebas, una que da la razón al error:

```js
test('desde 200', () => assert.equal(descuento(200), 170));
```

```bash
fragua comprobar --sin-aislar
```

**Qué deberías ver:** «NO CUMPLE LO ACORDADO», aunque las pruebas pasan. Pon `0.8` y `160`, repite, y haz un commit cuando diga «DEMOSTRADO».

**Cuéntanos:** ¿acordarías ejemplos así en tu trabajo? ¿Qué no pudiste expresar?

#### Tarea 3. Arregla un fallo sin papeleo

```bash
fragua defecto nuevo "Con 19.99 salen demasiados decimales" --esperado "17.99, con dos decimales"
```

Corrige `src/descuento.js` **sin** escribir la prueba, e intenta cerrarlo:

```js
export const descuento = (precio) => Math.round(precio * (precio >= 200 ? 80 : 90)) / 100;
```

```bash
fragua defecto cerrar --sin-aislar
```

**Qué deberías ver:** «NO DEMOSTRADO» y que el defecto sigue abierto. Añade la prueba y repite:

```js
test('dos decimales', () => assert.equal(descuento(19.99), 17.99));
```

Ahora te enseña qué se probó, pide tu código y dice «CERRADO». `fragua vigente` te enseña lo que rige hoy.

**Cuéntanos:** ¿es menos trabajo del que harías hoy, o más?

## 5. Cuéntalo

Escribe en el [formulario de review de la beta](https://github.com/carlos060798/FORGE/issues/new?template=review_beta.md) qué hiciste, qué viste y qué no entendiste. Es público: no pegues claves ni datos privados. Con dos o tres líneas basta, y lo que más ayuda es **la primera frase que no entendiste**, copiada tal cual. Un fallo de seguridad no va ahí: ver [SECURITY.md](../SECURITY.md).

No envíes nada de un archivo `.env`, datos de otras personas, código que no puedas hacer público ni la carpeta `.sdd/`, que puede llevar tu nombre, tu correo de Git y rutas de tu equipo. Mira las capturas antes: las rutas de Windows suelen llevar tu nombre de usuario. No hay plazos de respuesta: lo mantiene una persona ([SUPPORT.md](../SUPPORT.md)).

Si instalaste desde el repositorio, el formulario pide la versión exacta (el commit). **Dónde:** TERMINAL, desde la carpeta `prueba-fragua`:

```bash
git -C ../FORGE rev-parse --short HEAD
```

## Si falla

| Síntoma | Causa | Arreglo |
|---|---|---|
| PowerShell: «la ejecución de scripts está deshabilitada en este sistema» | PowerShell intenta el guion `.ps1` de npm | Escribe `fragua.cmd` en lugar de `fragua` (y `npm.cmd` en lugar de `npm`), o usa el Símbolo del sistema para las órdenes que no sean los bloques de PowerShell |
| `fragua` no se reconoce | La terminal es anterior a la instalación, o la carpeta global de npm no está en su PATH | Cierra la terminal, abre otra y repite. Si sigue, escribe `node <ruta de la carpeta FORGE>/cli/index.js` donde dice `fragua` |
| `npm view fragua version` responde `E404` | El paquete no existe en npm | Instala desde el repositorio (paso 1) |
| «✗ Integración desconocida: "<x>". Las válidas son: claude, codex, …» | Clave de herramienta mal escrita en el paso 2 | Usa una de la lista |
| «✗ fragua init no conoce «<opción>». No se ha escrito nada.» | Opción mal escrita | `fragua init --help` |
| El paso 3 dice «PENDIENTE DE REVISIÓN HUMANA» en vez de «CON ERRORES» | El bloque de PowerShell no creó `index.html` con el enlace roto (por ejemplo, lo pegaste en el Símbolo del sistema) | Repite el bloque en PowerShell |
| El paso 4 responde «Fragua detuvo esta acción: el evento no es un JSON válido (…)» | El texto no llegó como JSON a la orden (comillas cambiadas al pegar) | Copia el bloque tal cual, en PowerShell |
| Otro error | — | `fragua doctor` dice qué le falta a tu equipo. Cuéntanos el mensaje |

## Para quitarlo

**Dónde:** TERMINAL, desde la carpeta `prueba-fragua`:

```bash
fragua desinstalar              # en tu proyecto: solo enseña qué borraría, qué editaría y qué dejaría
fragua desinstalar --confirmar  # lo hace
npm uninstall -g fragua         # quita la orden de tu equipo (solo si la instalaste global)
```

**Qué deberías ver:** la primera orden lista «Borraría (N archivos que escribió Fragua)» y termina con «No se ha cambiado nada.»; la segunda termina con «Hecho: N archivos borrados, …». Tu salida variará.

`fragua desinstalar` borra del proyecto solo lo que reconoce como escrito por esta versión de Fragua; un archivo que cambiaste se deja y se lista. **No quita:** la carpeta `.sdd/` (especificaciones, decisiones y registros con tus datos), la instalación global (es la tercera línea), el plugin de Claude Code si lo instalaste como plugin (se quita desde Claude Code), la clave local de aprobaciones ni la clave de API de tu entorno. Verificado solo en Windows. Detalle: [DESINSTALAR.md](DESINSTALAR.md) y el [apartado 5 de la guía de equipo](QUIERO-INTEGRARLO-EN-MI-EQUIPO.md#5-para-quitarlo-del-proyecto); qué datos quedan y cómo se borran: [DATOS-Y-PRIVACIDAD.md](DATOS-Y-PRIVACIDAD.md).

Después borra las carpetas `prueba-fragua` y `FORGE` si no las quieres.

## Próximos pasos

1. La primera tarea con un modelo de verdad, que sí gasta dinero: [PRIMEROS-15-MINUTOS.md](PRIMEROS-15-MINUTOS.md).
2. El recorrido completo sin modelo real, si clonaste el repositorio y tienes Docker en marcha: `node scripts/demostracion.mjs` desde la carpeta `FORGE` ([Quiero integrarlo en mi equipo](QUIERO-INTEGRARLO-EN-MI-EQUIPO.md)). Si instalaste solo desde npm no tienes esa carpeta y no hay una orden equivalente documentada.
3. Qué viene: [PLAN-DE-MEJORAS.md](PLAN-DE-MEJORAS.md).

Límites: [GARANTIAS-Y-LIMITES.md](GARANTIAS-Y-LIMITES.md) y [PROBLEMAS-CONOCIDOS.md](PROBLEMAS-CONOCIDOS.md).
