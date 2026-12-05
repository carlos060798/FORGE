# 05. Fortalezas, debilidades y competencia

> Tipo: Guía
> Fecha: 2026-11-28. Base: `docs/analisis/DOFA-2026-11-28.md` (código de la rama `desarrollo` en `5e83456`) y `docs/analisis/COMPETIDORES-2026-11-28.md` (los dos son análisis internos, no publicados).

**Escrito para:** una persona que no conoce Fragua (también llamado FORGE) ni a sus competidores y necesita decidir con honestidad si le conviene usarlo. No hace falta saber de desarrollo guiado por especificaciones: cada término se explica la primera vez que aparece.

## Cómo leer este capítulo

Este capítulo no vende nada. Dice lo que Fragua hace bien, lo que hace mal o aún no hace, y frente a qué compite. Las fortalezas y las debilidades pesan lo mismo.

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
- **Evidencia.** Los argumentos del `docker run` se comprobaron por mutación `[C]` (se alteró el código para ver si las pruebas lo notaban). Entre los marcos SDD revisados, ninguno presenta este rasgo como central `[C]`.
- **Límite.** Esa comparación sale de resúmenes de buscador, no de las páginas oficiales de los otros marcos. No hay mediciones que contrasten este enfoque con los demás. El aislamiento con Docker real se comprobó solo en Windows; fuera de Windows queda sin comprobar.

### F2. Honestidad documental

- **Qué es.** El proyecto publica sus límites: una tabla de estado, una lista de límites conocidos y marcas de «sin probar».
- **Evidencia.** De 61 afirmaciones auditadas por un crítico, 35 se cumplen, 10 en parte, 4 no y 12 no se pudieron verificar `[C]`. Los límites declarados coinciden con el código en su mayoría.
- **Límite.** Hay incoherencias reales: cifras viejas, una ayuda desactualizada y un README que dice que el guardián «bloquea secretos» cuando no bloquea cualquier lectura (ver D5 y D6). Ser honesto en general no impide tener errores concretos.

### F3. Pruebas y CI

- **Qué es.** CI significa integración continua: un servicio que ejecuta las pruebas automáticamente en cada cambio.
- **Evidencia.** La suite local tiene unas 4900 pruebas. El 2026-11-28, sobre el commit `9689619`, la CI de GitHub pasó entera: Linux (Node 20 y 22), Windows y Docker real `[V]`.
- **Límite.** El estado publicado el 2026-11-28 sobre `5e83456` estaba en rojo: fallaban 40 pruebas por fixtures de prueba (ver D13); la reparación solo está en local y su CI **no está verificada**. La CI no cubre macOS. El 2026-11-29 la suite local de `tmp/unificar` dio 5189 pruebas, 0 fallos y 35 omitidas, con tipos y `npm run emular` en verde `[V]`.

### F4. Agnosticismo de diseño

- **Qué es.** Agnóstico quiere decir «que no depende de un solo proveedor». Hay doce destinos de instalación (los agentes o editores donde se copian los comandos), cuatro proveedores de modelos y un tope de gasto de 2 USD por defecto `[C]`.
- **Límite.** Un proveedor de modelos está sin probar con su API real (Gemini se probó solo contra un servidor falso) y con modelo real solo se probó Anthropic `[V]`. Ninguna herramienta de terceros se probó `[V]`. Que el diseño permita muchos destinos no significa que funcionen todos.

### F5. Metodología completa en español

- **Qué es.** Plantillas, comandos y guías en español para todo el flujo.
- **Evidencia.** No se halló un marco equivalente en español `[C]`.
- **Límite.** Es un nicho pequeño. «No se halló» viene de búsquedas de un crítico, no de un censo.

### F6. Camino mínimo

- **Qué es.** El perfil esencial instala 6 comandos; `doctor` (el comando que diagnostica la instalación) termina con un «siguiente paso»; la mayoría de los errores de la línea de órdenes dicen qué hacer `[V]`.
- **Límite.** El primer paso del camino documentado probablemente se detiene (ver D3), y `fragua ui` no arranca en Windows (ver D7).

### F7. La verificación se puede usar por separado

- **Qué es.** `fragua verificar` funciona sin modelo y se expone por MCP (un protocolo para que otras herramientas llamen a funciones de un programa). Se puede exportar a Spec Kit y OpenSpec; la licencia es MIT; el estado vive en archivos de texto `[C]`.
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
| D2 | El guardián rompía la herramienta tras `init` en proyectos `commonjs` | Corregida e integrada en `tmp/unificar` (2026-11-29); sin publicar |
| D3 | El primer paso documentado probablemente se detiene | Corregida en `tmp/unificar` (constitución provisional); sin probar en Claude Code real |
| D4 | El marco no se aplica a sí mismo | Abierta |
| D5 | El guardián no bloquea cualquier lectura de secretos | Parcial: `Read` de claves y rutas, `eval`, N1 y (desde el 2026-11-30) `cat .en*` corregidos; `curl -d @.env` y `cat ~/.ssh/id_rsa` por Bash siguen pasando (repetido el 2026-12-01) |
| D6 | Documentación desactualizada o contradictoria | Abierta (la ayuda de `fragua --help` ya no recomienda `fragua mcp`; falta la documentación) |
| D7 | `fragua ui` no arranca en Windows | Corregida en `tmp/unificar`; sin publicar |
| D8 | Madurez: un mantenedor, paquete sin publicar | Abierta |
| D9 | Superficie grande | Abierta |
| D10 | Aprobaciones con clave local | Abierta |
| D11 | Tiempos de arranque | Informativa |
| D12 | Mensaje contradictorio sobre el público | Abierta |
| D13 | La integración publicada el 2026-11-28 estaba en rojo (fixtures de prueba) | Reparada en local, sin publicar; CI sin verificar |
| D14 | Contenido generado por IA y autoverificado | Abierta |
| D15 a D20 | Alias del estado, `init --help` que instalaba, CRLF en `config get`, presets sin efecto, contradicciones menores, guardián evadible | Ver el DOFA; D15, D16 y D17 corregidas en `tmp/unificar`; D18 y D19 sin verificar de nuevo; D20 parcial (ver D5) |

### D1. Reproducibilidad

- **Qué pasa.** Con Claude Code, una clave de Anthropic y Docker se llega al ciclo completo. Sin alguno de ellos, no.
- **Vías parciales sin clave de Anthropic.** Ollama (modelos locales), el proveedor de pruebas, `--motor clasico` y `fragua verificar` `[V]`.
- **Puntuación.** Un crítico lo puntuó 4 de 10 `[O]`. Es una opinión, no una medida.

### D2. El guardián quedaba roto tras `init` (corregido e integrado en `tmp/unificar`, sin publicar)

- **Qué pasaba.** El guardián es un conjunto de hooks (programas que se ejecutan antes de que el agente use una herramienta) que bloquea acciones peligrosas. En proyectos con `"type": "commonjs"` (lo que escribe `npm init -y`), los hooks, escritos como módulos ESM, fallaban con «Cannot use import statement outside a module». Como el guardián «falla cerrado» (ante un error, bloquea), bloqueaba la herramienta entera `[V]`.
- **Estado.** Corregido en el commit `86b8d4c` (fusión `809032d`): `init` copia `guardian/package.json` con `"type": "module"`. Está integrado en la rama local `tmp/unificar` y **no publicado**: quien instale desde la rama publicada (`5e83456`) sigue sufriéndolo. Un barrido de instalación lo confirmó desde el paquete empaquetado.

### D3. El primer paso del camino documentado probablemente se detiene

- **Qué pasa.** `/sdd.especificar` ordena «ejecuta /sdd.constitucion primero» y sale con error 1 si falta `.sdd/memoria/constitucion.md`. Tras `init` esa carpeta está vacía y `/sdd.constitucion` no se instala en el perfil esencial `[V por lectura e instalación real]`.
- **Qué falta.** Ejecutarlo dentro de Claude Code para saber si el modelo se detiene o sigue por su cuenta `[D]`.
- **Actualización 2026-11-29.** En `tmp/unificar`, `/sdd.especificar` ya no se detiene: si falta la constitución crea una provisional («BORRADOR — sin ratificar», con la fecha de ratificación sin rellenar; no ratifica nada) y sigue. Falta verlo en Claude Code real.

### D4. El marco no se aplica a sí mismo

- **Los números.** Hay 53 especificaciones: 25 en borrador, 17 en implementación, 11 aprobadas y 0 completadas. El índice dice 24, 18 y 11 `[V]`.
- **El problema de fondo.** Las 11 se aprobaron el 2026-11-28 en un solo bloque «por delegación del dueño, pendiente de ratificación», anotado por un agente tras una respuesta en el chat. El Principio II de la constitución del propio proyecto prohíbe que un agente marque aprobaciones `[V]`. La constitución sigue «pendiente de ratificación» desde 2026-10-03 y `estado.json` marca la versión 4.2.0 `[V]`.
- **Lo que ya reconoce el proyecto.** La especificación `gobierno-delegacion`, aún en borrador, trata el tema `[V]`.
- **Además.** Varias especificaciones se escribieron después del código `[C]`, lo contrario de lo que el método predica.

### D5. El guardián no bloquea cualquier lectura de secretos

- **Lo que pasaba (2026-11-28).** Pasaban `cat .en*`, `cat .e?v`, `curl -d @.env`, `cat ~/.ssh/id_rsa` y la herramienta Read sobre `~/.ssh/id_rsa`. Se bloqueaban `cat .env` y `rm -rf /` `[V]`.
- **Lo que pasa hoy (2026-12-01, repetido en `tmp/unificar` a5557f2; el 2026-11-29 pasaban también `cat .en*` y `cat .e?v`).** `cat .en*` y `cat .e?v` ya se bloquean `[V]`; siguen pasando `curl -d @.env`, `cat ~/.ssh/id_rsa` por Bash, `x=.env; cat $x` y `cat "$(echo .env)"` `[V]`. La herramienta `Read` (y `Grep` y `Glob`) sobre `~/.ssh/id_rsa`, `.aws/credentials`, `.npmrc` y `.netrc` **ya se bloquea** `[V]`.
- **Matiz justo.** La documentación lo llama «red de seguridad, no un límite», y las garantías fuertes son del motor del ciclo, no del hook.
- **Lo que está mal.** El README dice que el guardián «bloquea secretos», y eso está inflado `[V]`.

### D6. Documentación desactualizada o contradictoria

Cifras viejas (24 frente a 53 especificaciones; 31 frente a 34 pruebas omitidas); `fragua --help` no lista `aprobar` aunque la guía lo exige (comprobado de nuevo el 2026-11-29: sigue sin listarlo); la ayuda `/sdd.ayuda` enseña una sintaxis que ya no existe; el README da por abierto un hueco que el código ya cierra `[V/C]`. Nótese que el error va en las dos direcciones: a veces la documentación promete de más y a veces de menos.

### D7. `fragua ui` no arranca en Windows

`cli/comandos/ui.js:33` importaba una ruta absoluta sin convertirla a URL `[V]`. Afecta a una interfaz opcional, no al ciclo. Corregido en `tmp/unificar` (`pathToFileURL`); sin publicar.

### D8. Madurez

Un solo mantenedor, paquete sin publicar, ninguna herramienta de terceros probada, con modelo real solo Anthropic y Gemini contra un servidor falso `[V]`.

### D9. Superficie grande

Tras `init` con el perfil esencial hay 6 comandos, 6 agentes y 9 skills (paquetes de instrucciones en Markdown que el agente carga cuando hacen falta), además de la documentación copiada a `.sdd/docs` y las plantillas. El README anuncia 39 comandos `[V]`. `doctor` suele mostrar avisos que dependen del entorno (Docker apagado, clave ausente).

### D10. Aprobaciones con una clave local

Las aprobaciones se firman con una clave local legible por el mismo usuario. No sirven como control entre personas y el propio repositorio lo admite. Falta la prueba en un terminal real `[V]`.

### D11. Tiempos

Medidos en una máquina Windows: `--help` 0,5 s, `doctor` 7,4 s, `init` 23,9 s en su primera ejecución `[V]`. Otro crítico midió 4 a 12 s por orden y 2 min 43 s para instalar el paquete `[C]`. Varía según la orden y la máquina; no es un defecto grave, pero sí una fricción.

### D12. Mensaje contradictorio sobre el público

El README dice «No (todavía)» a quien espera algo «no-code» y que se necesita Docker y una clave. En cambio `/forge` se dirige al «citizen developer» (persona sin formación técnica) y promete «yo me encargo del resto» `[V]`.

### D13. La integración publicada hoy está en rojo

En `origin/desarrollo` (`5e83456`) fallaban 40 pruebas en Linux y en Windows, casi todas de `fragua run` y `fragua resume`: el comando se detenía antes con «No se puede leer la spec para comprobar su aprobación» `[V]`. **La causa eran los fixtures de las pruebas**, que no preparaban una spec con aprobación firmada frente a la puerta nueva (mensaje del commit `8604ee2`); no era un defecto del producto ni tenía relación con el alias `especificacion_activa`. El commit anterior (`9689619`) estaba en verde. La reparación está solo en local (`e656da5` en el `desarrollo` de la otra sesión); si hoy la CI está en verde sobre un commit publicado **no está verificado**.

### D14. Contenido mayoritariamente generado por IA y autoverificado

381 de unos 411 commits están bajo un mismo usuario local; en el índice, la verificación habitual es «autoevaluación» sin revisión independiente `[C]`. Esto no invalida el contenido, pero quita una capa de control que otros proyectos sí tienen.

### Balance de las dos secciones

El DOFA lista ocho fortalezas y veinte debilidades (D1 a D20; esta sección detalla D1 a D14 y resume D15 a D20 en la tabla de estado). Las debilidades son más numerosas porque son más fáciles de comprobar con el código en la mano; no significa que el proyecto sea «más malo que bueno». Todas las fortalezas llevan un límite, y la más importante (F1) es también la que menos se ha comparado con mediciones. Algunas debilidades son defectos concretos con arreglo corto (D2, D7), otras son estructurales (D4, D8) y no se arreglan con un parche.

---

## 3. Las alternativas, explicadas

**Aviso.** La información de esta sección procede de resúmenes de buscador consultados el 2026-11-28. No se abrieron las páginas oficiales. Las cifras (estrellas, precios) pueden estar desactualizadas o contradecirse entre fuentes. Todo lo que dice «`[NV]`» no se pudo comprobar. No se hicieron pruebas de ninguna de estas herramientas.

### 3.1 Marcos de desarrollo guiado por especificaciones

**GitHub Spec Kit.** Es un kit de código abierto de GitHub. Se instala con una línea de órdenes (`specify init`) y propone un flujo por fases `[NV]`. (Una versión anterior detallaba las fases como «principios, especificación, plan, tareas, implementación»; ese detalle lo añadió quien redactó la guía y no está en las fuentes consultadas, así que se retira.) Según los resúmenes se lanzó en septiembre de 2025, su web indica más de 96 000 estrellas y más de 30 integraciones, y un blog de terceros lo da como MIT. La fecha exacta de esas cifras `[NV]`.

**OpenSpec.** Es una alternativa ligera. En lugar de varios documentos por fase, mantiene un documento de especificación «vivo» y un ciclo de tres pasos: proponer, aplicar, archivar. Es MIT, se instala con npm (Node 20.19 o superior) y cubre entre 20 y 25 herramientas. Las estrellas varían mucho entre fuentes `[NV]`. Se posiciona contra el exceso de ceremonia.

**BMAD-METHOD.** Es un método donde varios agentes de IA hacen de roles de un equipo ágil (los roles concretos `[NV]`: un detalle añadido sin fuente en una versión anterior se retira). Una fuente secundaria le atribuye unas 49 000 estrellas en junio de 2026. Su licencia `[NV]`.

**Kiro (AWS).** Es un IDE (editor de código) propietario de Amazon, construido alrededor de las especificaciones. Tiene un plan gratuito y planes por créditos. Los precios hallados son de agosto de 2025 y cambian `[NV]`.

**Tessl.** Es un registro de skills y especificaciones. Estuvo en beta cerrada y, desde enero de 2026, se reposicionó hacia un registro de skills con una alianza de seguridad (Snyk). Su precio no es público.

### 3.2 Agentes e IDEs que ya traen planificación propia

Un agente de programación es un asistente de IA que lee y modifica código. Varios ya traen un «modo plan» (el agente propone un plan y espera aprobación antes de escribir código), de modo que parte de lo que hace Fragua ya viene incluido.

- **Claude Code.** El agente de Anthropic sobre el que Fragua se apoya. Tiene modo plan, skills, hooks, plugins y un sandbox (jaula de sistema operativo) con restricción de red y de escritura. Si el sandbox no puede arrancar, por defecto se ejecuta sin él salvo que se configure lo contrario. Los precios muestran discrepancias entre blogs.
- **Cursor.** Editor con IA, propietario, con modo plan. Su estructura de precios cambia y las fuentes se contradicen.
- **GitHub Copilot.** Tiene un agente de plan en VS Code que se puede entregar a un agente en la nube. Su integración oficial con Spec Kit está sin confirmar.
- **Aider.** Herramienta de terminal, licencia Apache 2.0, unas 50 000 estrellas, con un «modo arquitecto». Dos fuentes lo describen con poca actividad reciente.
- **Devin.** Un «ingeniero autónomo» en la nube, propietario. Sus planes y precios muestran discrepancias.

### 3.3 Tabla comparativa por dimensiones

«Sin comprobar» significa que ni los resúmenes ni este equipo lo verificaron. La columna de Fragua es la única respaldada por revisión del código; las demás son lo que dicen resúmenes de buscador.

| Dimensión | Fragua | Spec Kit | OpenSpec | BMAD-METHOD | Kiro | Tessl | Agentes con plan propio |
|---|---|---|---|---|---|---|---|
| Tipo | Marco de línea de órdenes, MIT | Kit de código abierto, MIT según un blog | Ligero, MIT | Método de agentes con roles | IDE propietario | Registro de skills | Productos (Claude Code, Cursor, Copilot, Aider, Devin) |
| Flujo spec, plan, tareas | Sí `[V]` | Sin comprobar | Sin comprobar | Sin comprobar | Sin comprobar | Sin comprobar | Plan sí; spec formal sin comprobar |
| Verificar ejecutando en contenedor sin red y decidir por código de salida | Sí, rasgo central `[C]` | Sin comprobar; no se presenta como central | Sin comprobar | Sin comprobar | Sin comprobar | Sin comprobar | Claude Code: sandbox parecido, no cierra el ciclo; Devin: entornos propios |
| Idioma de la metodología | Español completo | Sin comprobar | Sin comprobar | Sin comprobar | Sin comprobar | Sin comprobar | No aplica |
| Herramientas cubiertas | 12 destinos de instalación (ninguno de terceros probado) | 30 o más según su web `[NV]` | 20 a 25 | Sin comprobar | Es su propio IDE | Sin comprobar | Cada uno es la suya |
| Adopción y comunidad | Un mantenedor, sin publicar | Más de 96 000 estrellas según su web `[NV]` | Dispar entre fuentes `[NV]` | Unas 49 000 estrellas, jun. 2026 `[NV]` | Respaldo de AWS | Beta cerrada, luego registro | Grandes, salvo Aider con poca actividad reciente |
| Respaldo institucional | Ninguno | GitHub | Sin comprobar | Sin comprobar | AWS | Con alianza de seguridad (Snyk) | Empresas grandes |
| Coste | Gratuito más coste del modelo; tope de 2 USD por defecto `[C]` | Sin comprobar | Sin comprobar | Sin comprobar | Plan gratuito y créditos; datos de ago. 2025 `[NV]` | No público | Discrepancias entre blogs |
| Ligereza | Superficie grande (D9) | Sin comprobar | Se posiciona como ligero | Sin comprobar | Sin comprobar | Sin comprobar | Depende |
| Interoperar con las otras | Exporta a Spec Kit y OpenSpec, sin probar con herramientas reales | Sin comprobar | Sin comprobar | Sin comprobar | Sin comprobar | Sin comprobar | No aplica |

Fuentes: resúmenes de buscador y las páginas listadas en `COMPETIDORES-2026-11-28.md` (análisis interno, no publicado) (entre ellas el artículo de Martin Fowler sobre tres herramientas SDD), consultadas el 2026-11-28. Ninguna página oficial se abrió.

### 3.4 Mapa de posicionamiento (retirado)

Una versión anterior de esta guía incluía un mapa de dos ejes que colocaba a Spec Kit, OpenSpec, BMAD, Kiro y los agentes con modo plan en «verificación débil». **Se retira el 2026-11-29**: ninguna de las fuentes consultadas dice eso. Lo que las fuentes permiten afirmar es otra cosa: de esas herramientas **no se comprobó** si verifican ejecutando (la tabla anterior lo marca «Sin comprobar»), y ninguna de las páginas oficiales se abrió. Un mapa que las pone en «verificación débil» presentaba como hecho una opinión sin evidencia, y por eso no se conserva ni siquiera rotulado.

Lo único que se mantiene, con su cautela: Fragua presenta como rasgo central ejecutar el código en un contenedor sin red y decidir por código de salida `[C]`; que otros no lo presenten como central no demuestra que no lo hagan, y no hay mediciones que comparen los enfoques.

--- SBX
  OTR --- SK
  FRA -.- OTR
  SBX -.- SK
```

Qué debe verse: Fragua es la única caja del cuadrante superior izquierdo (verificación fuerte, adopción baja); casi todos los demás están en la fila de abajo, con verificación débil o sin comprobar.

---

## 4. Dónde es diferente, dónde va por detrás, dónde es indistinguible

Estas conclusiones vienen de las fuentes de los competidores (resúmenes) más el DOFA.

### Dónde sí es diferente

1. **Verificar ejecutando, sin red, y decidir por código de salida.** Entre los marcos SDD revisados, ninguno lo presenta como rasgo central. El sandbox de Claude Code y los entornos de Devin se acercan, pero ninguno cierra el bucle «genera, ejecuta, decide el reintento por código». Cautela: no hay mediciones y la comparación parte de resúmenes.
2. **Metodología completa en español.** Diferencial real pero en un nicho pequeño.
3. **Verificación utilizable por separado** (`fragua verificar`, MCP, sin modelo). Es una parte separable, aunque sin probar con terceros.

### Dónde va por detrás

1. **Adopción y comunidad.** Decenas de miles de estrellas en otros frente a un paquete sin publicar con un solo mantenedor.
2. **Cobertura de herramientas.** 12 destinos (ninguno de terceros probado) frente a 30 o más.
3. **Respaldo institucional.** Spec Kit (GitHub) y Kiro (AWS) tienen empresas detrás.
4. **Madurez práctica.** Camino inicial con tropiezos (D3, corregido en local, sin probar en Claude Code real), integración publicada en rojo el 2026-11-28 (D13, reparada solo en local), gobierno incoherente (D4).
5. **Revisión independiente.** Casi todo el contenido es generado y autoverificado (D14).

### Dónde es indistinguible

1. **El flujo especificación, plan y tareas.** Es el mismo patrón que Spec Kit y Kiro.
2. **Skills, hooks y plugins en Markdown.** Es el mecanismo estándar.
3. **El modo plan.** Claude Code, Copilot, Cursor y Aider ya lo traen.

```mermaid
flowchart LR
  subgraph DIF["Diferente"]
    D1["Verificar por codigo de salida en contenedor sin red"]
    D2["Metodologia en espanol"]
    D3["Verificacion separable"]
  end
  subgraph IND["Indistinguible"]
    I1["Flujo spec, plan, tareas"]
    I2["Skills, hooks, plugins"]
    I3["Modo plan"]
  end
  subgraph ATR["Por detras"]
    T1["Adopcion y comunidad"]
    T2["Cobertura de herramientas"]
    T3["Respaldo institucional"]
  end
```

Qué debe verse: tres columnas con tres elementos cada una; la columna «Diferente» es la más pequeña en peso práctico y la de «Por detrás» es la más grande en tamaño de lo que falta.

---

## 5. Cuándo elegirlo y cuándo no

### Árbol de decisión: ¿debería usarlo?

```mermaid
flowchart TB
  S["Quiero probar Fragua"] --> Q1{"Tengo Claude Code, clave de Anthropic y Docker?"}
  Q1 -- "No" --> R1["Todavia no. Solo fragua verificar o Ollama si te interesa la verificacion"]
  Q1 -- "Si" --> Q2{"Es para un equipo que lo adoptara como proceso?"}
  Q2 -- "Si, mas de unas pocas personas" --> R2["No lo adoptes hoy como proceso. Haz un piloto individual"]
  Q2 -- "No, es personal" --> Q3{"Lo que me interesa es la verificacion o la metodologia en espanol?"}
  Q3 -- "Si" --> R3["Adecuado para un piloto personal, con los defectos conocidos a la vista"]
  Q3 -- "No, quiero solo planificar" --> R4["Usa el modo plan de tu agente o un marco ligero"]
```

Qué debe verse: la mayoría de los caminos terminan en «todavía no», «piloto individual» o «usa otra cosa»; solo uno llega a «adecuado», y con condiciones.

### Perfiles y recomendación honesta

**Perfil A. Equipo de cinco personas que busca un proceso común.**
Recomendación (la del crítico, compartida aquí): no adoptarlo hoy como proceso de un equipo de cinco. Motivos: un solo mantenedor `[V]`, paquete sin publicar `[V]`, aprobaciones con clave local que no sirven como control entre personas (D10), integración en rojo (D13) y gobierno propio incoherente (D4). Una persona del equipo puede hacer un piloto individual (ver perfil C) y el equipo, si le interesa la idea, puede usar solo la verificación.

**Perfil B. Persona sin formación técnica que quiere «que se encargue de todo».**
Recomendación: no es para ti hoy. El propio README dice «No (todavía)» a ese público y exige Docker y una clave. El mensaje de `/forge` que promete «yo me encargo del resto» contradice al README (D12); guíate por el README.

**Perfil C. Desarrollador individual curioso con Claude Code, clave y Docker.**
Recomendación: es el perfil para el que está pensado. Haz un piloto en un proyecto pequeño, no crítico. Espera tropiezos en el primer paso (D3), aplica primero el arreglo del guardián si te toca un proyecto `commonjs` (D2) y no confíes en el guardián como protección de secretos (D5).

**Perfil D. Persona o equipo que ya usa Spec Kit u OpenSpec y quiere verificar de verdad.**
Recomendación: no cambies de marco. Usa solo `fragua verificar` (funciona sin modelo, MCP, exportación a Spec Kit y OpenSpec), y trátalo como una capa añadida. La exportación y la interoperación están sin probar con herramientas reales `[V]`, así que haz una prueba corta antes de depender de ella.

**Perfil E (extra). Hispanohablante que enseña o aprende SDD.**
Recomendación: la metodología en español y la honestidad documental son útiles como material. Úsalo como lectura, no como proceso de producción.

### Cinco ejemplos de decisión

**Ejemplo 1. Una consultora de cinco personas quiere un proceso común.**
Situación: les gustó la idea de que el modelo no decida solo cuándo algo está bien. Decisión: no adoptarlo como proceso. Razón: las aprobaciones con clave local no sirven entre personas (D10) y hay un solo mantenedor (D8). Alternativa: que una persona haga un piloto de dos semanas y, si el resultado convence, que el equipo use solo la verificación.

**Ejemplo 2. Una desarrolladora con Claude Code y Docker quiere probarlo un fin de semana.**
Situación: proyecto personal de baja criticidad. Decisión: sí, como piloto. Preparación: ejecutar `doctor`, crear a mano `.sdd/memoria/constitucion.md` si el primer paso se detiene (D3; esa solución es una sugerencia sin probar) y no depender del guardián para proteger secretos (D5).

**Ejemplo 3. Un equipo ya usa OpenSpec y sufre código «verificado» solo por el modelo.**
Situación: quieren una comprobación real. Decisión: añadir solo `fragua verificar` y exportar desde OpenSpec. Condición: probar la interoperación primero, porque no hay prueba con la herramienta real `[V]`.

**Ejemplo 4. Alguien sin Docker y sin clave de Anthropic.**
Situación: quiere «probar Fragua». Decisión: todavía no el ciclo completo. Vías parciales: Ollama, el proveedor de pruebas, `--motor clasico` y `fragua verificar` (D1). No obtendrá la propuesta de valor central.

**Ejemplo 5. Un instalador pega en su documentación interna `npx fragua init`.**
Situación: el paquete no está publicado. Decisión: no hacerlo. `npx` ejecutaría lo que exista en npm con ese nombre (A7); el README ya avisa de que `npx forge` descarga otro paquete `[V]`. Instalar solo desde el repositorio, tal como lo documenta el proyecto (la instalación documentada no se pudo comprobar).

**Ejemplo 6. Una responsable técnica evalúa si merece la pena el esfuerzo frente a esperar al producto base.**
Situación: usa Claude Code a diario y el plan nativo le basta. Decisión: seguir con el modo plan nativo; revisar Fragua si necesita verificación aislada con decisión por código. Razón: la planificación es la parte más expuesta a absorción (sección 6).

---

## 6. Riesgos de absorción y escenarios a 12 meses

**Absorción** significa que un producto base (Claude Code, Copilot, Cursor) incorpora de serie lo que hace una herramienta como Fragua, y esta deja de hacer falta. La fuente de los riesgos son resúmenes y juicios de un crítico `[C]`; son hipótesis, no previsiones medidas.

### Relación con los productos base

```mermaid
flowchart LR
  BASE["Producto base: Claude Code u otro agente"]
  FRA["Fragua"]
  BASE -->|"ofrece modo plan y skills"| FRA
  BASE -->|"ofrece sandbox y hooks"| FRA
  FRA -->|"usa como motor y destino de instalacion"| BASE
  FRA -->|"anade ciclo verificado y metodologia"| EXTRA["Capa propia"]
  EXTRA -.->|"si el base la copia, desaparece"| BASE
```

Qué debe verse: las flechas entre el producto base y Fragua van en los dos sentidos; Fragua depende del producto base, y la capa propia (línea punteada) es lo único que el producto base podría copiar.

### Línea de riesgo por componente

El riesgo de que el producto base lo absorba, según el análisis fuente: alto para la planificación y las skills, medio para el guardián y el sandbox, bajo a medio para el ciclo verificado.

```mermaid
flowchart LR
  P["Planificacion y skills: riesgo ALTO"] --> G["Guardian y sandbox: riesgo MEDIO"]
  G --> C["Ciclo verificado por codigo de salida: riesgo BAJO A MEDIO"]
  C --> M["Metodologia en espanol: riesgo BAJO, mercado pequeno"]
```

Qué debe verse: una línea ordenada de mayor a menor riesgo de absorción; el ciclo verificado queda al final entre lo más protegido. La ubicación de la metodología en español en esta línea es una deducción de este capítulo `[D]`, no del análisis fuente.

| Componente | Riesgo de absorción | Por qué (según el análisis fuente) |
|---|---|---|
| Planificación | Alto | Plan mode nativo en Claude Code, Copilot, Cursor y Aider |
| Skills | Alto | Estándar abierto de skills; mecanismo común |
| Guardián | Medio | El sandbox de Claude Code reduce el hueco (A2); además el guardián tiene huecos propios (D5) |
| Sandbox | Medio | Claude Code ya lo trae |
| Ciclo verificado por código de salida | Bajo a medio | Nadie lo presenta como central; podría cambiar sin aviso |
| Metodología en español | Bajo (pero mercado pequeño) | Deducción de este capítulo `[D]` |

### Tres escenarios a 12 meses

Son ejercicios de imaginación con base en lo anterior. No son predicciones ni tienen probabilidades medidas.

```mermaid
flowchart TB
  HOY["Hoy: beta honesta, integracion en rojo, un mantenedor"]
  HOY --> OPT["Optimista: nicho de verificacion consolidado"]
  HOY --> REA["Realista: capa de verificacion y metodologia en espanol, uso pequeno"]
  HOY --> PES["Pesimista: absorbido o abandonado"]
```

Qué debe verse: tres salidas desde el mismo punto de partida; solo la optimista requiere acciones concretas del mantenedor antes de que ocurran.

**Optimista.** Se corrigen D13, D3, D5 y D7; se publica el paquete bajo su nombre; la verificación separable se prueba con Spec Kit y OpenSpec reales y funciona; aparecen mediciones públicas que contrastan el ciclo verificado con otros enfoques. Se vuelve la «capa de verificación» que otros marcos recomiendan. Para llegar aquí hace falta que la ventaja de F1 se demuestre con casos medidos y que no haya un segundo mantenedor que falle.

**Realista.** Se cierran los defectos más visibles, pero sigue siendo un proyecto de un mantenedor, con uso pequeño y sobre todo hispanohablante. Los productos base mejoran el plan y el sandbox y el guardián pierde sentido. Fragua sobrevive como capa de verificación y metodología en español, no como marco general. La conclusión del análisis fuente apunta a este escenario: una apuesta de nicho con ventana limitada.

**Pesimista.** Los productos base incorporan verificación en sandbox con decisión por código, el estándar de skills hace trivial copiar el resto, el mantenedor deja el proyecto, la integración en rojo no se arregla y un nombre sin publicar (A7) provoca un incidente de cadena de suministro. El proyecto queda como archivo de ideas.

### Qué haría cambiar de escenario

- A favor del optimista: ciclo en verde, paquete publicado, casos medidos, segundo mantenedor, interoperación probada.
- A favor del pesimista: absorción por el producto base (A1, A2), consolidación en otros marcos (A3), abandono (A6), incidente con `npx` (A7).

---

## 7. La matriz DOFA en lenguaje llano

DOFA es lo mismo que SWOT: Debilidades, Oportunidades, Fortalezas, Amenazas. Las fortalezas y debilidades son internas (dependen del proyecto); las oportunidades y amenazas son externas (dependen del mercado). Los cruces son propuestas de acción, no resultados.

### Las oportunidades y amenazas externas

Son juicios de mercado de un crítico con resúmenes de buscador como fuente: léanse como hipótesis `[C]`.

**Oportunidades.**
- **O1.** El estándar abierto de skills, publicado por Anthropic y donado a una fundación, abarata la portabilidad. Las cifras de adopción son dispares.
- **O2.** Crece la preocupación por la seguridad de las skills; un guardián y un sandbox propios responden a ella.
- **O3.** La crítica de que «el spec se desvía del código» favorece verificar ejecutando.
- **O4.** Un nicho hispanohablante sin marco SDD completo.
- **O5.** La verificación independiente se puede usar sin adoptar el resto del marco.
- **O6.** Interoperar con Spec Kit y OpenSpec en vez de competir.

**Amenazas.**
- **A1.** Los agentes base absorben planificación y skills (riesgo alto).
- **A2.** El sandbox de Claude Code reduce el hueco del guardián (riesgo medio).
- **A3.** Consolidación en pocos marcos con masa crítica y respaldo institucional.
- **A4.** La crítica del exceso de ceremonia del SDD; OpenSpec se posiciona contra ella.
- **A5.** Planes y precios de los proveedores cambian a menudo; parte de las herramientas de terminal se estanca.
- **A6.** Un solo mantenedor.
- **A7.** Riesgo de cadena de suministro por nombres sin publicar: tres documentos recomendaban `fragua mcp` (desde el 2026-11-29 `fragua --help` ya no lo recomienda) y la documentación usa `npx fragua …` en unos diez sitios, mientras el paquete no está publicado `[V]`. Es más grave en el servidor MCP, que accede a archivos.
- **A8.** Metadatos de licencia incoherentes: `LICENSE` nombra a un titular y `GOVERNANCE.md` a otro `[C]`.

### Diagrama de la matriz

```mermaid
flowchart TB
  subgraph FO["FO: fortalezas con oportunidades"]
    FO1["F1 con O3 y O5: verificacion como capa separable y medible"]
    FO2["F8 con O2: pocas dependencias como argumento de seguridad"]
    FO3["F7 con O6: interoperar"]
  end
  subgraph FA["FA: fortalezas contra amenazas"]
    FA1["F1 y F3 frente a A1 y A2: demostrar con casos medidos"]
    FA2["Condicion previa: CI en verde sobre un commit publicado (D13 reparado solo en local)"]
  end
  subgraph DO["DO: debilidades con oportunidades"]
    DO1["D1 con O5: modo de demostracion sin clave ni Docker"]
    DO2["D9 con O1: instalar menos por defecto"]
    DO3["D3 y D7: corregir antes de ensenar el camino"]
  end
  subgraph DA["DA: debilidades contra amenazas"]
    DA1["D4 con A6: ratificar constitucion y decidir delegacion"]
    DA2["D6 con A7: quitar npx forge y npx fragua de la documentacion"]
    DA3["D9 con A4: perfil minimo solo verificar"]
  end
```

Qué debe verse: cuatro recuadros, uno por cruce; los de la parte de debilidades (DO y DA) son tareas de arreglo, y los de fortalezas (FO y FA) son maneras de aprovechar lo que ya funciona.

### Los cuatro cruces explicados en llano

**FO: lo que ya funciona, aprovechando lo que el entorno ofrece.** Fragua hace bien una cosa: decidir por código de salida. Como crece la crítica de que las especificaciones se desvían del código (O3) y como la verificación se puede usar suelta (O5), la propuesta es ofrecerla como una pieza aparte y medible. Que tenga pocas dependencias (F8) es un argumento ante quien se preocupa por la seguridad de las skills (O2). Que exporte a Spec Kit y OpenSpec (F7) permite no competir con ellos sino acompañarlos (O6).

**FA: lo que ya funciona, contra lo que viene de fuera.** Si los productos base copian la planificación y el sandbox (A1, A2), la defensa no es decir que Fragua es mejor, sino demostrarlo con casos medidos usando las pruebas y la CI (F1, F3). Condición previa de sentido común: la CI debe estar en verde (D13). Hoy no lo está en la rama publicada.

**DO: arreglar defectos para no desperdiciar la oportunidad.** Hay interés potencial, pero un visitante nuevo se encontraría con la exigencia de clave y Docker (D1), una superficie enorme (D9) y un primer paso que se detiene (D3) o una interfaz que no abre en Windows (D7). Propuestas: un modo de demostración sin clave ni Docker, instalar menos por defecto y corregir el camino antes de enseñarlo a una persona nueva.

**DA: arreglar defectos para no agravar las amenazas.** Un solo mantenedor (A6) combinado con un gobierno propio incoherente (D4) es una mala combinación: conviene ratificar la constitución y decidir la delegación (la especificación `gobierno-delegacion` ya lo propone). La documentación que recomienda comandos `npx` de un paquete sin publicar (D6 con A7) es una puerta abierta a un incidente de cadena de suministro: hay que quitarla hasta publicar. Y contra la crítica del exceso de ceremonia (A4), un perfil mínimo «solo verificar» (D9).

### Qué hacer antes de cualquier difusión

Según el DOFA, antes de enseñar Fragua a otras personas: D2 (corregido e integrado en `tmp/unificar`, falta publicarlo), D5 (parcial), D13 (reparado en local, falta publicar y ver la CI), D3 y D7 (corregidos en local, sin publicar).

### Conclusión del DOFA, en llano

La idea central, verificar ejecutando en un entorno aislado y decidir por códigos de salida, es defendible y poco común entre las alternativas revisadas. Lo demás (la metodología spec, plan y tareas) coincide con el patrón de otros marcos. Hoy es una beta honesta en sus límites, difícil de reproducir sin Claude Code, una clave y Docker, con deuda de coherencia en su propio gobierno y una rama de integración en rojo. La apuesta realista es una capa de verificación y seguridad más una metodología en español, no un marco general.

---

## 8. Cómo se hizo este análisis y qué límites tiene

### El proceso

El DOFA nace de cuatro críticos independientes y de un quinto que intentó refutarlo:

1. **Cuatro agentes críticos independientes**, cada uno con un enfoque: reproducibilidad, documentación frente a realidad, facilidad y alcance, y competidores.
2. **Un quinto agente, el refutador.** Intentó tumbar el primer borrador. Tumbó o matizó tres puntos, y la versión que se usa aquí ya los incorpora.
3. **Comprobaciones propias.** Ejecución de comandos y lectura del código en una máquina Windows.
4. **Un redactor** (este capítulo) que no añadió capacidades ni cifras nuevas: se apoya en el DOFA y en el informe de competidores, y no hizo búsquedas web.

```mermaid
flowchart LR
  C["Criticos independientes"] --> B["Borrador de DOFA"]
  B --> R["Refutador"]
  R --> V["DOFA corregido"]
  W["Resumenes de buscador"] --> X["Informe de competidores"]
  V --> Z["Este capitulo"]
  X --> Z
```

Qué debe verse: el DOFA pasa por un refutador antes de llegar al capítulo; el informe de competidores entra directo, sin refutación, porque sus fuentes son resúmenes.

### Qué no se pudo comprobar

- El flujo `/sdd.*` dentro de Claude Code.
- El aislamiento con Docker real fuera de Windows.
- La instalación documentada (`git clone` y `npm install -g .`).
- El comportamiento en macOS.
- El estado actual de estrellas y precios de los competidores.
- Cualquier herramienta de terceros: ninguna se probó, ni los competidores ni la exportación a ellos.
- La comparación del rasgo central (F1) con las demás herramientas: sale de resúmenes, no de pruebas.

### Límites que conviene recordar

- **Las puntuaciones son opiniones.** El «4 de 10» de reproducibilidad y las valoraciones de riesgo (alto, medio, bajo) no tienen método publicado `[O]`. Úsense para ordenar la conversación, no para calcular.
- **La información de los competidores es de segunda mano.** Son resúmenes de buscador del 2026-11-28, no páginas oficiales. Las estrellas y los precios cambian y varias fuentes se contradicen.
- **Hay un riesgo de coherencia circular.** El contenido de Fragua es mayoritariamente generado por IA y autoverificado (D14), y este análisis también lo hizo un conjunto de agentes. Ninguno de los dos reemplaza a una persona que revise.
- **Una fotografía de un día.** El estado de la CI, el número de especificaciones y los defectos corresponden a `5e83456` y a la fecha 2026-11-28. Pueden haber cambiado cuando lo leas.
- **Los escenarios a 12 meses son imaginación disciplinada**, no pronósticos.

### Si vas a decidir con dinero o con un equipo

Repite las comprobaciones que te importen en tu entorno: ejecuta `doctor`, prueba el primer paso, abre las páginas oficiales de las alternativas y compara precios del día. Este capítulo te ahorra el trabajo de partida, no el de comprobar.

---
**Navegación:** [Índice](00-indice.md) · [← El ciclo verificado y la seguridad](04-ciclo-y-seguridad.md) · [Ejemplos →](06-ejemplos.md)
