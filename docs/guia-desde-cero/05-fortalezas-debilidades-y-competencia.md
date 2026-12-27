# 05. Fortalezas y debilidades

> Tipo: Guía
> **Foto del 2026-11-28:** lo que este capítulo dice del paquete, de ramas y de pruebas es de esos días. La 5.0.0-beta.1 está en npm desde el 2026-12-07; la 5.0.0-beta.3 no está publicada.
>
> **Estado (2026-12-06): guía histórica del 2026-11-28, conservada en el paquete como referencia. No es el punto de entrada y, por ahora, no se recomienda a quien llega** (decisión provisional, pendiente de la persona titular: T-18). Las cifras y los estados de este capítulo son de su fecha; lo vigente está en [ESTADO-ACTUAL.md](../ESTADO-ACTUAL.md), [GARANTIAS-Y-LIMITES.md](../GARANTIAS-Y-LIMITES.md) y [PROBLEMAS-CONOCIDOS.md](../PROBLEMAS-CONOCIDOS.md). Fragua es una beta experimental, no apta para producción: las herramientas objetivo son Claude Code y Codex CLI, las demás son experimentales o no se han probado en una sesión real, y Windows es la referencia.
> **Retirado el 2026-12-06:** las secciones de comparación con otras herramientas por nombre, los riesgos de absorción y los escenarios a 12 meses. Salían de resúmenes de buscador y de juicios de un crítico, no de pruebas, y la documentación de Fragua no compara con otras herramientas.
> Las menciones de este capítulo a la rama local `tmp/unificar`, a `origin/desarrollo` y a otra sesión de trabajo son ramas y commits de aquellos días: no son referencias vigentes. Lo vigente está en [ESTADO-ACTUAL.md](../ESTADO-ACTUAL.md).
> Fecha de los hechos: 2026-11-28. Base: `docs/analisis/DOFA-2026-11-28.md` (código de la rama `desarrollo` en `5e83456`; análisis interno, no publicado).

**Escrito el 2026-11-28 para:** una persona que no conoce Fragua (también llamado FORGE) y necesita decidir con honestidad si le conviene probarlo. No hace falta saber de desarrollo guiado por especificaciones: cada término se explica la primera vez que aparece.

## Cómo leer este capítulo

Este capítulo dice lo que Fragua hace bien y lo que hace mal o aún no hace. Las fortalezas y las debilidades pesan lo mismo.

Cada afirmación lleva una etiqueta que dice cuánta confianza merece:

| Etiqueta | Significa |
|---|---|
| `[V]` | Verificado ejecutando o leyendo el código. |
| `[C]` | Lo declara un crítico (un agente revisor) y no se repitió. |
| `[D]` | Deducido por lectura, sin ejecutarlo en su entorno real. |
| `[O]` | Opinión o puntuación de un crítico, sin método publicado. |
| `[NV]` | No verificado: no se pudo comprobar. |

Lo que no lleva `[V]` no debe leerse como un hecho.

### Qué es Fragua, en tres frases

Fragua es un marco de trabajo (un conjunto de comandos, plantillas y reglas) para programar con un agente de inteligencia artificial siguiendo un método: primero se escribe una especificación (un documento que dice qué debe hacer el software), luego un plan y luego tareas. Esa idea se llama desarrollo guiado por especificaciones, o SDD por sus siglas en inglés (*spec-driven development*). Su rasgo propio es que el código generado se ejecuta en un contenedor aislado, sin red, y el programa decide si la tarea salió bien o hay que reintentar según el código de salida de las pruebas, no según lo que opine el modelo.

Un contenedor es un entorno aislado dentro de la computadora, creado con una herramienta llamada Docker. Un código de salida es el número con que termina un programa: 0 significa éxito y cualquier otro valor significa fallo.

---

## 1. Qué hace bien

Cada fortaleza va con su evidencia y con su límite. Una fortaleza sin límite es propaganda.

### F1. El veredicto lo da un código de salida, no el modelo

- **Qué es.** Las pruebas se ejecutan en un contenedor sin red. El ciclo decide «éxito» o «reintentar» por el código de salida. El modelo no puede convencer al sistema de que «ya está bien».
- **Evidencia.** Los argumentos del `docker run` se comprobaron por mutación `[C]` (se alteró el código para ver si las pruebas lo notaban).
- **Límite.** No hay mediciones que contrasten este enfoque con otros, así que no se afirma que sea mejor. Que las pruebas pasen no prueba que el código sea correcto. El aislamiento con Docker real se comprobó solo en Windows; fuera de Windows queda sin comprobar.

### F2. Límites publicados

- **Qué es.** El proyecto publica sus límites: una tabla de estado, una lista de límites conocidos y marcas de «sin probar».
- **Evidencia.** Un crítico contrastó las afirmaciones de la documentación con el código y halló que la mayoría se cumplen, otras en parte y otras no `[C]`; el recuento no se repitió aquí.
- **Límite.** Hay incoherencias reales: cifras viejas, una ayuda desactualizada y un README que dice que el guardián «bloquea secretos» cuando no bloquea cualquier lectura (ver D5 y D6). Ser honesto en general no impide tener errores concretos.

### F3. Pruebas y CI

- **Qué es.** CI significa integración continua: un servicio que ejecuta las pruebas automáticamente en cada cambio.
- **Evidencia.** El 2026-11-28, sobre el commit `9689619`, la CI de GitHub pasó entera: Linux (Node 20 y 22), Windows y Docker real `[V]`. Las cifras de pruebas vigentes están en [ESTADO-ACTUAL.md](../ESTADO-ACTUAL.md).
- **Límite.** El estado publicado el 2026-11-28 sobre `5e83456` estaba en rojo: fallaban 40 pruebas por fixtures de prueba (ver D13), un periodo ya cerrado; el estado actual de la suite está en [ESTADO-ACTUAL.md](../ESTADO-ACTUAL.md) y la CI de GitHub no se ha comprobado sobre los commits de la beta. La CI no cubre macOS.

### F4. Agnosticismo de diseño

- **Qué es.** Agnóstico quiere decir «que no depende de un solo proveedor». Hay doce destinos de instalación (los agentes o editores donde se copian los comandos), cuatro proveedores de modelos y un tope de gasto de 2 USD por defecto `[C]`.
- **Límite.** Un proveedor de modelos está sin probar con su API real (Gemini se probó solo contra un servidor falso) y con modelo real solo se probó Anthropic `[V]`. Ninguna herramienta de terceros se probó `[V]`. Que el diseño permita muchos destinos no significa que funcionen todos.

### F5. Metodología completa en español

- **Qué es.** Plantillas, comandos y guías en español para todo el flujo.
- **Límite.** No se ha medido la calidad de los textos ni cuánta gente los usa; es un nicho pequeño.

### F6. Camino mínimo

- **Qué es.** El perfil esencial instala 6 comandos; `doctor` (el comando que diagnostica la instalación) termina con un «siguiente paso»; la mayoría de los errores de la línea de órdenes dicen qué hacer `[V]`.
- **Límite.** El primer paso del camino documentado probablemente se detiene (ver D3), y `fragua ui` no arranca en Windows (ver D7).

### F7. La verificación se puede usar por separado

- **Qué es.** `fragua verificar` funciona sin modelo y se expone por MCP (un protocolo para que otras herramientas llamen a funciones de un programa). Se puede exportar a archivos en un formato propio, inspirado en Spec Kit y OpenSpec pero no conforme con ellos; la licencia es MIT; el estado vive en archivos de texto `[C]`.
- **Límite.** Que se pueda exportar no se probó contra herramientas reales de terceros. La verificación sin modelo es la parte más aprovechable, pero también la menos conocida.

### F8. Pocas dependencias

- **Qué es.** Dos dependencias de ejecución (`@anthropic-ai/sdk`, `acorn`), un archivo de versiones fijas (lockfile) y `npm ci` en la CI `[V]`.
- **Límite.** Pocas dependencias reducen la superficie de ataque, pero no sustituyen una revisión de seguridad independiente, que no existe.

---

## 2. Qué hace mal o aún no hace

Esta sección tiene la misma extensión y el mismo detalle que la anterior a propósito. Indica también lo que ya se corrigió y lo que no.

| Id | Debilidad | Estado hoy |
|---|---|---|
| D1 | Difícil de reproducir sin Claude Code, clave de Anthropic y Docker | Abierta |
| D2 | El guardián rompía la herramienta tras `init` en proyectos `commonjs` | Corregida en 5.0.0-beta.1 (el instalador copia `guardian/package.json`); ver «Estado» en D2 |
| D3 | El primer paso documentado probablemente se detiene | Corregida en 5.0.0-beta.1 (constitución provisional); sin probar en una sesión real |
| D4 | El marco no se aplica a sí mismo | Abierta |
| D5 | El guardián no bloquea cualquier lectura de secretos | Parcial: `Read` de claves y rutas, `eval`, N1 y (desde el 2026-11-30) `cat .en*` corregidos; `curl -d @.env` y `cat ~/.ssh/id_rsa` por Bash siguen pasando (repetido el 2026-12-01) |
| D6 | Documentación desactualizada o contradictoria | Abierta (la ayuda de `fragua --help` ya no recomienda `fragua mcp`; falta la documentación; ver D6) |
| D7 | `fragua ui` no arranca en Windows | Corregida en 5.0.0-beta.1 (`pathToFileURL` en `cli/comandos/ui.js`); sin probar en una sesión real |
| D8 | Madurez: un mantenedor, paquete sin publicar en esa fecha | Abierta |
| D9 | Superficie grande | Abierta |
| D10 | Aprobaciones con clave local | Abierta |
| D11 | Tiempos de arranque | Informativa |
| D12 | Mensaje contradictorio sobre el público | Abierta |
| D13 | La integración publicada el 2026-11-28 estaba en rojo (fixtures de prueba) | Reparada (periodo histórico cerrado); estado actual de la suite en ESTADO-ACTUAL.md |
| D14 | Contenido generado por IA y autoverificado | Abierta |
| D15 a D20 | Alias del estado, `init --help` que instalaba, CRLF en `config get`, presets sin efecto, contradicciones menores, guardián evadible | Ver el DOFA; D15, D16 y D17 corregidas en la rama de aquel día (`tmp/unificar`, histórica) y no se volvieron a comprobar aquí; D18 y D19 sin verificar de nuevo; D20 parcial (ver D5) |

### D1. Reproducibilidad

- **Qué pasa.** Con Claude Code, una clave de Anthropic y Docker se llega al ciclo completo. Sin alguno de ellos, no.
- **Vías parciales sin clave de Anthropic.** Ollama (modelos locales), el proveedor de pruebas, `--motor clasico` y `fragua verificar` `[V]`.
- **Puntuación.** Un crítico lo puntuó 4 de 10 `[O]`. Es una opinión, no una medida.

### D2. El guardián quedaba roto tras `init` (en versiones anteriores; corregido en 5.0.0-beta.1)

- **Qué pasaba.** El guardián es un conjunto de hooks (programas que se ejecutan antes de que el agente use una herramienta) que bloquea acciones peligrosas. En proyectos con `"type": "commonjs"` (lo que escribe `npm init -y`), los hooks, escritos como módulos ESM, fallaban con «Cannot use import statement outside a module». Como en Claude Code un error del guardián bloquea la acción (no es lo mismo en todas las herramientas: ver [GARANTIAS-Y-LIMITES.md](../GARANTIAS-Y-LIMITES.md)), bloqueaba la herramienta entera `[V]`.
- **Estado.** Corregido en el commit `86b8d4c` (fusión `809032d`): `init` copia `guardian/package.json` con `"type": "module"`. Quien instale una versión anterior a esa corrección (como `5e83456`, el commit sobre el que se escribió este capítulo) sigue sufriéndolo. El código actual copia `guardian/package.json` (comprobado en `cli/comandos/instalar.js`); sigue pendiente verlo dentro de una sesión real de Claude Code. Un barrido de instalación lo confirmó desde el paquete empaquetado.

### D3. El primer paso del camino documentado probablemente se detiene

- **Qué pasa.** `/sdd.especificar` ordena «ejecuta /sdd.constitucion primero» y sale con error 1 si falta `.sdd/memoria/constitucion.md`. Tras `init` esa carpeta está vacía y `/sdd.constitucion` no se instala en el perfil esencial `[V por lectura e instalación real]`.
- **Qué falta.** Ejecutarlo dentro de Claude Code para saber si el modelo se detiene o sigue por su cuenta `[D]`.
- **Actualización 2026-11-29 (rama de aquel día, `tmp/unificar`, histórica; el comando actual conserva el comportamiento).** `/sdd.especificar` ya no se detiene: si falta la constitución crea una provisional («BORRADOR — sin ratificar», con la fecha de ratificación sin rellenar; no ratifica nada) y sigue. Falta verlo en una sesión real de Claude Code.

### D4. El marco no se aplica a sí mismo

- **Los números.** Hay 53 especificaciones: 25 en borrador, 17 en implementación, 11 aprobadas y 0 completadas. El índice dice 24, 18 y 11 `[V]`.
- **El problema de fondo.** Las 11 se aprobaron el 2026-11-28 en un solo bloque «por delegación del dueño, pendiente de ratificación», anotado por un agente tras una respuesta en el chat. El Principio II de la constitución del propio proyecto prohíbe que un agente marque aprobaciones `[V]`. La constitución sigue «pendiente de ratificación» desde 2026-10-03 y `estado.json` marca la versión 4.2.0 `[V]`.
- **Lo que ya reconoce el proyecto.** La especificación `gobierno-delegacion`, aún en borrador, trata el tema `[V]`.
- **Además.** Varias especificaciones se escribieron después del código `[C]`, lo contrario de lo que el método predica.

### D5. El guardián no bloquea cualquier lectura de secretos

- **Lo que pasaba (2026-11-28).** Pasaban `cat .en*`, `cat .e?v`, `curl -d @.env`, `cat ~/.ssh/id_rsa` y la herramienta Read sobre `~/.ssh/id_rsa`. Se bloqueaban `cat .env` y `rm -rf /` `[V]`.
- **Lo que pasa hoy (2026-12-01, repetido en la rama histórica `tmp/unificar` a5557f2; el 2026-11-29 pasaban también `cat .en*` y `cat .e?v`).** `cat .en*` y `cat .e?v` ya se bloquean `[V]`; siguen pasando `curl -d @.env`, `cat ~/.ssh/id_rsa` por Bash, `x=.env; cat $x` y `cat "$(echo .env)"` `[V]`. La herramienta `Read` (y `Grep` y `Glob`) sobre `~/.ssh/id_rsa`, `.aws/credentials`, `.npmrc` y `.netrc` **ya se bloquea** `[V]`.
- **Matiz.** La documentación lo llama «red de seguridad, no un límite», y lo más firme está en el motor del ciclo, no en el hook.
- **Lo que está mal.** El README dice que el guardián «bloquea secretos», y eso está inflado `[V]`.

### D6. Documentación desactualizada o contradictoria

Cifras viejas (24 frente a 53 especificaciones; 31 frente a 34 pruebas omitidas); el 2026-11-29 `fragua --help` no listaba `aprobar` aunque la guía lo exigía (hoy sí lo lista, según `cli/index.js`); la ayuda `/sdd.ayuda` enseña una sintaxis que ya no existe; el README da por abierto un hueco que el código ya cierra `[V/C]`. Nótese que el error va en las dos direcciones: a veces la documentación promete de más y a veces de menos.

### D7. `fragua ui` no arranca en Windows

`cli/comandos/ui.js:33` importaba una ruta absoluta sin convertirla a URL `[V]`. Afecta a una interfaz opcional, no al ciclo. Corregido después (`pathToFileURL` en `cli/comandos/ui.js`); no se probó en una sesión real.

### D8. Madurez

Un solo mantenedor, paquete sin publicar en esa fecha, ninguna herramienta de terceros probada, con modelo real solo Anthropic y Gemini contra un servidor falso `[V]`.

### D9. Superficie grande

Tras `init` con el perfil esencial hay 6 comandos, 6 agentes y 9 skills (paquetes de instrucciones en Markdown que el agente carga cuando hacen falta), además de la documentación copiada a `.sdd/docs` y las plantillas. El README anuncia 39 comandos `[V]`. `doctor` suele mostrar avisos que dependen del entorno (Docker apagado, clave ausente).

### D10. Aprobaciones con una clave local

Las aprobaciones se firman con una clave local legible por el mismo usuario. No sirven como control entre personas y el propio repositorio lo admite. Falta la prueba en un terminal real `[V]`.

### D11. Tiempos

Algunas órdenes tardan según la máquina. La guía no da tiempos porque los de su fecha no se repitieron; no es un defecto grave, pero sí una fricción.

### D12. Mensaje contradictorio sobre el público

El README dice «No (todavía)» a quien espera algo «no-code» y que se necesita Docker y una clave. En cambio `/forge` se dirige al «citizen developer» (persona sin formación técnica) y promete «yo me encargo del resto» `[V]`.

### D13. La integración publicada el 2026-11-28 estaba en rojo (periodo cerrado)

El 2026-11-28, en la rama publicada de entonces (`5e83456`), fallaban 40 pruebas en Linux y en Windows, casi todas de `fragua run` y `fragua resume`: el comando se detenía antes con «No se puede leer la spec para comprobar su aprobación» `[V]`. **La causa eran los fixtures de las pruebas**, que no preparaban una spec con aprobación firmada frente a la puerta nueva (mensaje del commit `8604ee2`); no era un defecto del producto ni tenía relación con el alias `especificacion_activa`. El commit anterior (`9689619`) estaba en verde. Hubo un periodo, ya cerrado, en que la integración estaba en rojo por esos fixtures; el estado actual de la suite está en [ESTADO-ACTUAL.md](../ESTADO-ACTUAL.md), y si la CI de GitHub está en verde sobre un commit publicado **no está verificado**.

### D14. Contenido mayoritariamente generado por IA y autoverificado

Casi todos los commits están bajo un mismo usuario local y, en el índice de especificaciones, la verificación habitual es «autoevaluación» sin revisión independiente `[C]`. Esto no invalida el contenido, pero quita una capa de control que otros proyectos sí tienen.

### Balance de las dos secciones

El DOFA lista ocho fortalezas y veinte debilidades (D1 a D20; esta sección detalla D1 a D14 y resume D15 a D20 en la tabla de estado). Las debilidades son más numerosas porque son más fáciles de comprobar con el código en la mano; no significa que el proyecto sea «más malo que bueno». Todas las fortalezas llevan un límite, y la más importante (F1) es también la que menos se ha comparado con mediciones. Algunas debilidades son defectos concretos con arreglo corto (D2, D7), otras son estructurales (D4, D8) y no se arreglan con un parche.

---

## 3. Comparaciones con otras herramientas (retiradas)

Una versión anterior de este capítulo describía por nombre otros marcos y asistentes, traía una tabla comparativa, un mapa de posicionamiento y una lista de dónde Fragua era «diferente», «iba por detrás» o era «indistinguible». **Se retira el 2026-12-06**: la información de esas secciones salía de resúmenes de buscador consultados el 2026-11-28 (ninguna página oficial se abrió, ninguna herramienta se probó) y no hay mediciones que comparen los enfoques. Una tabla así envejece en semanas y pesa más de lo que prueba. Si necesitas comparar, abre las páginas oficiales de lo que te interese y prueba cada herramienta en tu proyecto.

Lo que sí consta de Fragua, sin comparar: el rasgo que el proyecto presenta como propio es ejecutar las pruebas en un contenedor sin red (opcional) y decidir por código de salida (F1); el flujo especificación, plan y tareas y el modo plan son patrones comunes; la verificación se puede usar por separado (F7).

---

## 5. Cuándo elegirlo y cuándo no

### Árbol de decisión: ¿debería usarlo?

```mermaid
flowchart TB
  S["Quiero probar Fragua"] --> Q1{"Tengo Claude Code o Codex CLI, clave de un proveedor y, si las pruebas van en contenedor, Docker?"}
  Q1 -- "No" --> R1["Todavia no. Solo fragua verificar o Ollama si te interesa la verificacion"]
  Q1 -- "Si" --> Q2{"Es para un equipo que lo adoptara como proceso?"}
  Q2 -- "Si, mas de unas pocas personas" --> R2["No lo adoptes hoy como proceso. Haz un piloto individual"]
  Q2 -- "No, es personal" --> Q3{"Lo que me interesa es la verificacion o la metodologia en espanol?"}
  Q3 -- "Si" --> R3["Adecuado para un piloto personal, con los defectos conocidos a la vista"]
  Q3 -- "No, quiero solo planificar" --> R4["Usa el modo plan de tu herramienta"]
```

Qué debe verse: la mayoría de los caminos terminan en «todavía no», «piloto individual» o «usa otra cosa»; solo uno llega a «adecuado», y con condiciones.

### Perfiles y recomendación honesta

**Perfil A. Equipo de cinco personas que busca un proceso común.**
Recomendación (la del crítico, compartida aquí): no adoptarlo hoy como proceso de un equipo de cinco. Motivos: un solo mantenedor `[V]`, paquete sin publicar en esa fecha `[V]`, aprobaciones con clave local que no sirven como control entre personas (D10), integración en rojo (D13) y gobierno propio incoherente (D4). Una persona del equipo puede hacer un piloto individual (ver perfil C) y el equipo, si le interesa la idea, puede usar solo la verificación.

**Perfil B. Persona sin formación técnica que quiere «que se encargue de todo».**
Recomendación: no es para ti hoy. El propio README dice «No (todavía)» a ese público y exige Docker y una clave. El mensaje de `/forge` que promete «yo me encargo del resto» contradice al README (D12); guíate por el README.

**Perfil C. Desarrollador individual curioso con Claude Code, clave y Docker.**
Recomendación: es el perfil para el que está pensado. Haz un piloto en un proyecto pequeño, no crítico. Espera tropiezos en el primer paso (D3), aplica primero el arreglo del guardián si te toca un proyecto `commonjs` (D2) y no confíes en el guardián como protección de secretos (D5).

**Perfil D. Persona o equipo que ya tiene su propio método y solo quiere un veredicto aislado de las pruebas.**
Recomendación: no cambies de método. Usa solo `fragua verificar` (funciona sin modelo y se expone por MCP), y trátalo como una capa añadida. Necesita Docker y la integración por MCP se probó en local con dos clientes (ver [ESTADO-ACTUAL.md](../ESTADO-ACTUAL.md)); haz una prueba corta antes de depender de ella.

**Perfil E (extra). Hispanohablante que enseña o aprende SDD.**
Recomendación: la metodología en español y la honestidad documental son útiles como material. Úsalo como lectura, no como proceso de producción.

### Cinco ejemplos de decisión

**Ejemplo 1. Una consultora de cinco personas quiere un proceso común.**
Situación: les gustó la idea de que el modelo no decida solo cuándo algo está bien. Decisión: no adoptarlo como proceso. Razón: las aprobaciones con clave local no sirven entre personas (D10) y hay un solo mantenedor (D8). Alternativa: que una persona haga un piloto de dos semanas y, si el resultado convence, que el equipo use solo la verificación.

**Ejemplo 2. Una desarrolladora con Claude Code y Docker quiere probarlo un fin de semana.**
Situación: proyecto personal de baja criticidad. Decisión: sí, como piloto. Preparación: ejecutar `doctor`, crear a mano `.sdd/memoria/constitucion.md` si el primer paso se detiene (D3; esa solución es una sugerencia sin probar) y no depender del guardián para proteger secretos (D5).

**Ejemplo 3. Un equipo ya tiene su método y sufre código «verificado» solo por el modelo.**
Situación: quieren una comprobación real. Decisión: añadir solo `fragua verificar`. Condición: probarlo antes en un proyecto pequeño, porque no hay prueba con su flujo real `[V]`.

**Ejemplo 4. Alguien sin Docker y sin clave de Anthropic.**
Situación: quiere «probar Fragua». Decisión: todavía no el ciclo completo. Vías parciales: Ollama, el proveedor de pruebas, `--motor clasico` y `fragua verificar` (D1). No obtendrá la propuesta de valor central.

**Ejemplo 5. Un instalador pega en su documentación interna `npx fragua init`.**
Situación el 2026-11-28: el paquete no estaba publicado. Decisión de entonces: no hacerlo. `npx` ejecutaría lo que exista en npm con ese nombre (A7); el README ya avisa de que `npx forge` descarga otro paquete `[V]`. Instalar solo desde el repositorio, tal como lo documenta el proyecto (la instalación documentada no se pudo comprobar).

**Ejemplo 6. Una responsable técnica evalúa si merece la pena el esfuerzo frente a quedarse con el modo plan de su herramienta.**
Situación: usa Claude Code a diario y el plan nativo le basta. Decisión: seguir con el modo plan nativo; revisar Fragua si necesita verificación aislada con decisión por código.

---

## 6. Riesgos de absorción y escenarios a 12 meses (retirados)

Se retiran el 2026-12-06: eran hipótesis de un crítico sobre el mercado, sin probabilidades medidas, y comparaban por nombre con productos de terceros. Lo que queda de ese análisis, dicho sin comparar: Fragua depende de la herramienta de código donde se instala, un solo mantenedor la sostiene y su futuro no se puede prever desde aquí.

---

## 7. Qué hacer antes de enseñarla a otras personas

Según el DOFA de su fecha (2026-11-28; estados al 2026-11-29): D2 (guardián tras `init` en proyectos `commonjs`, corregido en una rama local y sin publicar), D3 y D7 (corregidos en local, sin publicar), D5 (parcial) y D13 (reparado en local; la CI sobre un commit nuevo no se verificó). El estado vigente de cada uno está en [PROBLEMAS-CONOCIDOS.md](../PROBLEMAS-CONOCIDOS.md) y [ESTADO-ACTUAL.md](../ESTADO-ACTUAL.md).

**Conclusión, en llano.** La idea central, verificar ejecutando en un entorno aislado y decidir por códigos de salida, es el rasgo propio de Fragua; no se ha medido frente a otros enfoques. Lo demás (la metodología especificación, plan y tareas) sigue un patrón común. Hoy es una beta experimental con sus límites declarados, difícil de reproducir sin una herramienta objetivo, una clave y, según el caso, Docker, con deuda de coherencia en su propio gobierno.

---

## 8. Cómo se hizo este análisis y qué límites tiene

### El proceso

El DOFA nace de varios críticos independientes (agentes revisores, cada uno con un enfoque: reproducibilidad, documentación frente a realidad, facilidad y alcance) y de otro que intentó refutarlo; tumbó o matizó tres puntos, y la versión que se usa aquí ya los incorpora. Las comprobaciones propias fueron ejecuciones de comandos y lectura del código en una máquina Windows. Quien redactó este capítulo no añadió capacidades ni cifras nuevas.

### Qué no se pudo comprobar

- El flujo `/sdd.*` dentro de Claude Code.
- El aislamiento con Docker real fuera de Windows.
- La instalación documentada (`git clone` y `npm install -g .`).
- El comportamiento en macOS.
- Cualquier herramienta de terceros con Fragua.

### Límites que conviene recordar

- **Las puntuaciones son opiniones.** El «4 de 10» de reproducibilidad y las valoraciones de riesgo no tienen método publicado `[O]`. Úsense para ordenar la conversación, no para calcular.
- **Hay un riesgo de coherencia circular.** El contenido de Fragua es mayoritariamente generado por IA y autoverificado (D14), y este análisis también lo hizo un conjunto de agentes. Ninguno de los dos reemplaza a una persona que revise.
- **Una fotografía de un día.** El estado de la CI, el número de especificaciones y los defectos corresponden a `5e83456` y a la fecha 2026-11-28. Pueden haber cambiado cuando lo leas.

### Si vas a decidir con dinero o con un equipo

Repite las comprobaciones que te importen en tu entorno: ejecuta `doctor`, prueba el primer paso y lee [ESTADO-ACTUAL.md](../ESTADO-ACTUAL.md). Este capítulo te ahorra el trabajo de partida, no el de comprobar.

---
**Navegación:** [Índice](00-indice.md) · [← El ciclo verificado y la seguridad](04-ciclo-y-seguridad.md) · [Ejemplos →](06-ejemplos.md)