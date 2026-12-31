# Fragua (antes FORGE): inicio corto

> **Fragua es experimental.** No la uses en producción ni sobre código que no puedas perder. Qué es, qué hace y qué no, con simulaciones: [QUE-ES-FRAGUA.md](docs/QUE-ES-FRAGUA.md).

> English: [QUICK-START.en.md](QUICK-START.en.md) (traducción de este documento; si difieren, manda el español).

> Tipo: Tutorial
> Última revisión: 2026-12-30, contra el código de la 5.0.0-beta.4 (pasos, requisitos, instalación, órdenes, proveedores y mensajes). No se ejecutó `npm install -g` ni ninguna llamada a un modelo

Fragua es un framework de desarrollo guiado por especificaciones en español: una persona aprueba la especificación, otro rol escribe las pruebas, el veredicto lo da el código de salida y un tope de gasto limita las llamadas al modelo. Referencia: Claude Code en Windows; las demás herramientas son experimentales. «Referencia» quiere decir dónde más se ha comprobado, no que funcione probado de extremo a extremo con un modelo. Las herramientas objetivo de esta beta son Claude Code y Codex CLI; las demás (Gemini CLI, Antigravity, Cursor, GitHub Copilot y otras herramientas de código) son experimentales o no se han probado en una sesión real. Esta guía es para quien ya usa una de esas dos en una terminal y sabe leer la salida de unas pruebas; quien no programa no puede seguirla sin ayuda. Ninguna, tampoco Claude Code ni Codex CLI, está probada de extremo a extremo con un modelo en esta versión; qué se comprobó en cada una, en [docs/ANFITRIONES.md](docs/ANFITRIONES.md) y [docs/USO-EN-OTRAS-HERRAMIENTAS.md](docs/USO-EN-OTRAS-HERRAMIENTAS.md). Tiene un ciclo que da una tarea por buena solo si sus pruebas pasan: en tu equipo, **sin aislamiento** (el código que escribe el modelo se ejecuta con tus permisos), si la especificación dice `pruebas_en: equipo` (lo que propone el asistente si no eliges; para aislarlo, elige `pruebas_en: docker`), o en un contenedor Docker sin red si dice `pruebas_en: docker` o no declara el campo. Qué hace y qué no: [docs/QUE-ES-FRAGUA.md](docs/QUE-ES-FRAGUA.md). Versión 5.0.0-beta.4 (preparada, sin publicar; en npm está la 5.0.0-beta.3), **beta pública experimental**: [pruébala sin clave ni gasto](docs/PROBAR-EN-5-MINUTOS.md) y [cuenta qué te pasó](https://github.com/carlos060798/FORGE/issues/new?template=review_beta.md).

## Empieza aquí: cinco pasos

Esta es la ruta guiada, la que instala `fragua init`. Empieza por `/forge` (en Codex, `$forge`).

1. **Instalar** (TERMINAL): los pasos de «Instalar», más abajo, con `fragua init` y `fragua doctor`.
2. **Definir** (CHAT): `/forge "tu idea en una frase"`. Te acompaña por la idea, la especificación, el diseño si hay pantalla, el plan y las tareas, y se detiene a pedirte la firma.
3. **Aprobar** (TERMINAL): `fragua aprobar spec`, tú, tras leer el resumen y la especificación. Firmas todo junto, una sola vez; si después cambia algo de lo que aprobaste, tienes que aprobarlo otra vez.
4. **Construir** (CHAT): di que ya firmaste; el asistente sigue con `/sdd.implementar`.
5. **Comprobar**: `/sdd.estado` en el CHAT. En la TERMINAL, `fragua pedido` (beta.4) dice qué está comprobado de lo que pediste, y `fragua verificar` da el veredicto de las pruebas (necesita Docker).

`/forge` no quita la necesidad de saber leer una especificación y sus veredictos, ni hace que el resultado esté bien a la primera: hay que revisarlo.

### Vía técnica

Si prefieres llevar cada paso tú (`fragua init --ruta tecnico`), firmas dos veces. En el CHAT: `/sdd.especificar "tu idea en una frase"`; después, en la TERMINAL, `fragua aprobar spec`; y de nuevo en el CHAT `/sdd.planificar`, `/sdd.tareas` y `/sdd.implementar`. Vuelve a aprobar tras las tareas: la firma las cubre.

Los modos (con clave, con suscripción, solo comprobar, camino ligero) están en la [tabla del README](README.md#modos).

## Requisitos

Antes de la primera orden: Windows 10 u 11 (la referencia; Linux es experimental y macOS está sin probar), Node ≥ 20, una herramienta objetivo ya instalada y con tu cuenta (Claude Code o Codex CLI; los ejemplos usan Claude Code; para otras, [docs/USO-EN-OTRAS-HERRAMIENTAS.md](docs/USO-EN-OTRAS-HERRAMIENTAS.md)), Git, Docker solo si eliges aislar las pruebas (`pruebas_en: docker` en la especificación) o usas `fragua verificar` o `fragua comprobar` (este, sin Docker con `--sin-aislar`, beta.4) y un proveedor de modelos para construir. Con clave, en el entorno: `ANTHROPIC_API_KEY` (el único probado con un modelo real), o la de otro proveedor (`OPENAI_API_KEY`, `GEMINI_API_KEY`; Ollama, local, no la necesita), o tu suscripción a Claude Code o Codex, experimental (ver «Proveedor de modelo»). Fragua no elige un proveedor por ti. El uso con clave se paga aparte de tu suscripción a la herramienta, y el tope de gasto de Fragua es una estimación propia, no contrastada con una factura.

## Instalar (desde el repositorio)

> **En Windows, antes de copiar órdenes:** con la configuración que trae Windows, PowerShell puede negarse a ejecutar `npm` y `fragua` («la ejecución de scripts está deshabilitada en este sistema»). Escribe `npm.cmd` donde dice `npm` y `fragua.cmd` donde dice `fragua`, o usa el **Símbolo del sistema** (búscalo como `cmd` en el menú Inicio). No hace falta cambiar la seguridad de tu equipo.

Se ejecuta en una TERMINAL. Estos pasos sirven esté publicado el paquete en npm o no. La publicación es un paso aparte: si `npm view fragua version` responde con un número y `npm view fragua repository.url` nombra `carlos060798/FORGE`, puedes usar `npm install -g fragua@beta` en lugar de clonar; si responde `E404`, no está publicado. Hoy npm da la 5.0.0-beta.3, sin lo marcado aquí con (beta.4). Si `fragua --version` responde `5.0.0-beta.1`, no la uses: tiene un [problema de seguridad](SECURITY.md#carpetas-ajenas).

```bash
git clone https://github.com/carlos060798/FORGE
cd FORGE
npm install
npm install -g .
fragua --version
cd /ruta/a/mi-proyecto
fragua init        # ruta guiada (7 órdenes: camino principal y diseño) y preset lean
fragua doctor      # diagnóstico; acaba con «Siguiente paso»
```

**Qué deberías ver:** `fragua --version` responde con la versión y `fragua doctor` acaba con un apartado «Siguiente paso»; tu salida variará. Eso comprueba que la orden está instalada y que las piezas están en su sitio; no prueba que tu herramienta ejecute los hooks ni que el ciclo funcione con un modelo. La orden de terminal es `fragua`. Opciones de `init` (`--detalle`, `--ruta tecnico`, `--modo`, `--template`, `--integracion`): [docs/getting-started.md](docs/getting-started.md).

## Primer uso

¿Quieres ver antes el recorrido, sin clave ni gasto? En la carpeta que clonaste: `npm run demostracion` (sin modelo real; el ciclo necesita Docker). [Qué enseña](docs/QUIERO-INTEGRARLO-EN-MI-EQUIPO.md#2-el-camino-completo-en-una-orden-sin-clave-y-sin-gasto).

En el CHAT de la herramienta, `/forge`. En una TERMINAL real, cuando te pida la firma: `fragua aprobar spec`. El recorrido orden a orden, por la vía técnica, está en [docs/PRIMEROS-15-MINUTOS.md](docs/PRIMEROS-15-MINUTOS.md). Con un modelo real se gasta, y nadie ha medido cuánto tarda.

## Órdenes de terminal usadas con más frecuencia

```bash
fragua status                   # en qué paso vas y qué sigue
fragua aprobar spec             # aprobación humana de la spec
fragua run                      # ciclo de tareas; pruebas en tu equipo o en Docker según la spec (puede gastar dinero)
fragua resume                   # retomar o decidir una pausa
fragua verificar                # veredicto de pruebas sin modelo
fragua comprobar                # si tus pruebas demuestran el cambio que ya tienes
fragua pedido                   # lo que pediste frente a lo comprobado (beta.4)
fragua run --copia              # construir sin tocar tu carpeta; después, fragua copia (beta.4)
fragua versiones                # puntos guardados; fragua volver <número> los recupera (beta.4)
fragua logs --last 20           # consumo de tokens
fragua ui                       # dashboard en localhost:3001, sin autenticación
fragua decisions list           # registro de decisiones de arquitectura
```

Antes de firmar y de construir ves una estimación de llamadas y el tope (beta.4); no es un precio. Lista completa: `fragua ayuda --todo` y [docs/referencia-cli.md](docs/referencia-cli.md).

## Proveedor de modelo

Si no fijas ninguno, el motor lo deduce de la credencial que haya en tu entorno; sin ninguna, se detiene. Para fijarlo en el proyecto:

```bash
fragua config set llm.provider ollama   # anthropic | openai | ollama | gemini | suscripcion-claude | suscripcion-codex
```

La orden escribe `provider:` dentro de la sección `llm:` de `.sdd/sdd.config.yaml`. Si editas el archivo a mano, añade la línea a la sección que ya hay: con dos `llm:`, `fragua run` se detiene. También vale la variable `FRAGUA_LLM_PROVIDER`. Solo Anthropic se ha probado con llamadas reales; OpenAI, Ollama y Gemini, contra servidores falsos, sin probar con el modelo real ([docs/PROBLEMAS-CONOCIDOS.md](docs/PROBLEMAS-CONOCIDOS.md)). El modo por turnos (`motor.implementador: turnos`) funciona con cualquiera de los cuatro que declare herramientas; si el elegido no las admite, `fragua run` se detiene con el código de salida 11 en vez de pasar a otro modo u otro proveedor.

Con `suscripcion-claude` o `suscripcion-codex` (experimental) construye con tu plan en vez de con una clave: gasta su cupo, con un tope de 60 llamadas y 600.000 tokens al día por proyecto, y pide tu permiso con un código en tu terminal. Las condiciones de cada proveedor sobre este uso no están aclaradas.

## Quitarlo

```bash
fragua desinstalar              # en tu proyecto: solo enseña qué borraría, qué editaría y qué dejaría
fragua desinstalar --confirmar  # lo hace
npm uninstall -g fragua         # quita la orden de tu equipo (solo si la instalaste global)
```

`fragua desinstalar` borra del proyecto solo lo que reconoce como escrito por esta versión de Fragua; un archivo que cambiaste se deja y se lista. **No quita:** la carpeta `.sdd/` (especificaciones, decisiones y registros con tus datos), la instalación global (es la tercera línea), el plugin de Claude Code si lo instalaste como plugin (se quita desde Claude Code), la clave local de aprobaciones ni la clave de API de tu entorno. Detalle: [apartado 5 de la guía de equipo](docs/QUIERO-INTEGRARLO-EN-MI-EQUIPO.md#5-para-quitarlo-del-proyecto); qué datos quedan y cómo se borran: [aviso de datos](docs/PRIMEROS-15-MINUTOS.md#6-datos-qué-escribe-fragua-a-dónde-va-y-cómo-se-borra).

## Si falla

En la ruta guiada, la beta.4 dice qué pasó, por qué y qué hacer; con `--detalle` sale también el texto técnico que se cita aquí.

| Síntoma | Causa | Arreglo |
|---|---|---|
| PowerShell dice «la ejecución de scripts está deshabilitada en este sistema» | La configuración que trae Windows no deja ejecutar `npm` ni `fragua` | Escribe `npm.cmd` y `fragua.cmd`, o usa el Símbolo del sistema |
| `npm view fragua version` responde `E404` | El paquete no está publicado en npm | Instala desde el repositorio, como arriba |
| `fragua run` termina con el código 12 y «No hay proveedor de modelos configurado ni credencial: no se llamó a ninguno y Fragua no elige por ti.» | No hay proveedor elegido ni clave en tu entorno | `fragua config set llm.provider anthropic` (u otro) y define su clave en tu entorno |
| `fragua run` termina con el código 4 | La especificación pide Docker y Docker no responde | Arranca Docker, o elige `pruebas_en: equipo` (sin aislamiento) y vuelve a aprobar la especificación |

Más casos: [docs/TROUBLESHOOTING.md](docs/TROUBLESHOOTING.md).

## Más

Próximos pasos: [Los primeros 15 minutos](docs/PRIMEROS-15-MINUTOS.md) · [Configuración](docs/configuration.md) · [Estado actual](docs/ESTADO-ACTUAL.md) · [Límites](docs/limitations.md)
