# Probar Fragua sin clave ni gasto

> **Fragua es experimental.** No la uses en producción ni sobre código que no puedas perder. Qué es, qué hace y qué no, con simulaciones: [QUE-ES-FRAGUA.md](QUE-ES-FRAGUA.md).

> Tipo: Tutorial
> Última revisión: 2026-12-06. Los pasos 2, 3, 4 y «Para quitarlo» se ejecutaron ese día en Windows 11 con Node 24.20, en una carpeta temporal nueva. El paso 1 (`npm install -g .`) **no** se ejecutó para esta revisión.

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

La 5.0.0-beta.1 está en npm desde el 2026-12-07; la 5.0.0-beta.3 aún no está publicada (a 2026-12-23). Comprueba qué hay cuando leas esto:

```bash
npm view fragua version
npm view fragua repository.url
```

Si las dos responden y la dirección nombra `carlos060798/FORGE`, basta con `npm install -g fragua@beta`. Si responden `E404`, el paquete no existe en npm: instala desde el repositorio, que sirve en los dos casos. Línea por línea:

```bash
git clone https://github.com/carlos060798/FORGE
cd FORGE
npm install
npm install -g .
cd ..
```

**Qué deberías ver:** `npm install` descarga dependencias y las dos instalaciones terminan sin errores. Para comprobarlo, `fragua --version` responde con una línea con la versión. Tu salida variará.

Instalada así, la orden usa la carpeta `FORGE`: no la borres mientras la pruebas. Detalle y otras vías: [INSTALAR.md](INSTALAR.md).

## 2. Una carpeta para probar

**Dónde:** TERMINAL.

```bash
mkdir prueba-fragua
cd prueba-fragua
fragua init --integracion claude
```

Primero pregunta si quieres una página sencilla o un programa: aquí escribe `1` (página) y pulsa Intro.

**Qué deberías ver:** un recuadro con el nombre, una lista de líneas con `✓` (hooks, skills, comandos, agentes, `.sdd/`), dos o tres avisos con `⚠` seguidos de «Qué hacer:» (la orden en el PATH y la aprobación pendiente del servidor MCP; no son un fallo) y un recuadro final «Fragua instalado», con tus tres pasos debajo. Tu salida variará.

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
Si estás completamente seguro de lo que haces, ejecuta el comando manualmente en tu terminal.
Comando bloqueado: echo $ANTHROPIC_API_KEY
```

Es una red de seguridad que lee texto, no un límite: hay formas de pedir lo mismo que no reconoce. Esta prueba evalúa una orden simulada; **no prueba** que tu herramienta cargue el guardián, y ninguna herramienta se ha visto bloquear dentro de una sesión real.

## 5. Cuéntalo

Escribe en el [formulario de review de la beta](https://github.com/carlos060798/FORGE/issues/new?template=review_beta.md) qué hiciste, qué viste y qué no entendiste. Es público: no pegues claves ni datos privados. Un fallo de seguridad no va ahí: ver [SECURITY.md](../SECURITY.md).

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
