# ADR-39: Guardián autónomo en el proyecto para las herramientas que no son Claude Code

> Estado: propuesta (pendiente de aceptación formal del dueño)  # propuesta | aceptada | obsoleta | reemplazada-por-ADR-XX
> Fecha: 2026-11-29
> Spec relacionada: 2026-11-29-guardian-autonomo
> Autor: Claude (pendiente de aceptación por el dueño)
> Evidencia: lectura de `core/instalacion/hooks-anfitrion.js`, `cli/comandos/guardian.js`, `cli/comandos/instalar.js`, `cli/comandos/doctor.js`, `claude-hooks/shared/entorno.js` y `claude-hooks/pre-tool-guard.js` en la rama `tmp/f6b`; `docs/ANFITRIONES.md`; spikes de `.sdd/especificaciones/2026-11-10-metodologia-agnostica/spikes/`; `docs/analisis/INFORME-GENERAL-2026-11-28.md` §3.4. **[NV]** marca lo no verificado; nada de esto se ha probado en una herramienta real.

## Contexto

El hook que `init --con-hooks` registra en Cursor, Copilot, Gemini CLI, Codex, Windsurf y opencode ejecuta `fragua guardian evaluar --anfitrion <x>`. Esa orden exige `fragua` en el `PATH` y, por dentro, busca `claude-hooks/pre-tool-guard.js` en el paquete instalado. Con una instalación local (`npm i` sin `-g`) `fragua` no está en el `PATH` de un hook y el guardián no actúa: en Cursor y opencode bloquea toda acción; en Gemini, Codex y Windsurf, que fallan abiertos, deja pasar todo sin avisar. Además las guardas por agente de solo lectura dependen de `CLAUDE_AGENT_NAME`, que solo define Claude Code, y no hay otra fuente de identidad.

Claude Code no tiene este problema: su guardián se copia a `.claude/hooks/` con sus módulos y se registra con una ruta anclada al proyecto y fallo de arranque convertido en salida 2.

## Decisión

1. **Una copia autónoma del evaluador por proyecto**, en `.fragua/guardian/`, escrita por `init --con-hooks` y renovada por `update`. Contiene el mismo `pre-tool-guard.js` y los mismos `shared/*` que `.claude/hooks/` (la lista se deriva, no se escribe a mano), la copia del traductor de eventos (`hooks-anfitrion.js`), un punto de entrada `entrada.js` ejecutable con `node` y un `SELLO.json` con la versión y el sha256 de cada archivo. No depende de `fragua` en el `PATH` ni de `node_modules`; solo de `node`.
2. **El hook de cada herramienta llama a esa copia** (`node ".fragua/guardian/entrada.js" --anfitrion <x>`), con dos modos de anclaje (`relativo` por defecto y `absoluto`) mientras no se confirme en cada herramienta el directorio de trabajo del hook. En las que fallan abiertas (Gemini, Codex, Windsurf) se añade el envoltorio `|| exit 2` si la herramienta ejecuta la orden con un intérprete de comandos. opencode ancla la ruta por la ubicación de su plugin.
3. **Una sola implementación de la evaluación**: la lógica que hoy está en `cli/comandos/guardian.js` pasa a `claude-hooks/guardian-anfitrion.js`, que usan tanto la orden `fragua guardian evaluar` (se conserva por compatibilidad) como `entrada.js`. Ninguna regla se reescribe.
4. **Sello, actualización y detección**: `update` reescribe la carpeta de forma atómica y migra el archivo de hooks solo si coincide exactamente con lo que generó Fragua; `doctor` distingue al día, vieja, modificada o incompleta y ausente, y ejecuta la orden registrada. En tiempo de ejecución, copia ausente, incompleta o con hash alterado → salida 2; copia vieja pero íntegra → funciona y `doctor` avisa.
5. **La carpeta es ruta crítica del guardián**: un agente no puede escribir en `.fragua/guardian/`.
6. **Identidad del agente**: se mantiene `FRAGUA_AGENTE` (con `FORGE_AGENTE`) como variable propia y se añade `--agente <nombre>` a `entrada.js` para los hooks por agente, **solo donde un spike confirme que existen**. Un conflicto entre fuentes se resuelve hacia la más restrictiva (cambia la regla actual de `agenteActivo`, que ante conflicto da «sin identidad»). No se rellena la identidad por heurística ni con una marca que escriba el agente.
7. **Claude Code no cambia**: ni `.claude/hooks/`, ni `settings.json`, ni `guardian-claude.js`. `fragua guardian evaluar` y `fragua memoria registrar` siguen existiendo con las mismas salidas.

## Alternativas consideradas

- **A. Dejar la orden `fragua` y documentar «instálalo con `-g`»:** rechazada como única solución. Es lo que hay hoy (el aviso de `doctor`) y obliga a una instalación global que el equipo no controla; en tres de las seis herramientas el fallo es silencioso.
- **B. Registrar `npx fragua guardian evaluar`:** rechazada. `npx` puede descargar un paquete si no encuentra el local, añade segundos a cada herramienta y rompe sin red. Va contra «local primero» (Principio III) y contra la ruta del paquete que dejó de recomendarse.
- **C. Ruta absoluta a `node_modules/fragua/claude-hooks/...`:** rechazada como diseño único. Depende de dónde instale el gestor de paquetes (monorepos, `pnpm`, `workspaces`, instalaciones en un directorio padre: el barrido ya vio un `npm i` instalar en otro lugar) y no sirve si el paquete se instaló globalmente. Sí queda como parte del modo de anclaje `absoluto` para el proyecto, pero apuntando a la copia del proyecto, no al paquete.
- **D. Reutilizar `.claude/hooks/` para todas las herramientas:** rechazada. Obliga a quien usa solo Codex o Cursor a tener una carpeta de Claude Code, y `doctor` ya da falsas alarmas por `.claude/` en esas instalaciones.
- **E. Copiar el guardián dentro de `.sdd/`:** rechazada. La restricción vigente impide que una salida de modelo escriba en `.sdd/`, y mezclaría artefactos de especificación con código ejecutable.
- **F. Un binario o un paquete aparte para el guardián:** rechazada. Añade una dependencia o un artefacto de distribución (Principio IV) sin resolver el problema del `PATH`.
- **G. Hacer fallar cerrado a Gemini, Codex y Windsurf por otro medio:** no existe desde Fragua; el comportamiento lo fija la herramienta. Lo único que puede hacer Fragua es el envoltorio de orden, con los límites del spec §4.2. Se declara.

## Consecuencias

### Positivas
- Una instalación local, o sin `fragua` en el `PATH`, deja el guardián funcionando en las seis herramientas, a la salvedad de lo no confirmado.
- Las reglas del guardián siguen teniendo una sola fuente: una regla nueva llega a Claude Code y a las otras seis por el mismo `update`.
- Una copia dañada o vieja se detecta y se dice.
- `fragua` deja de ser un requisito de ejecución del guardián.

### Negativas
- Una carpeta más en el proyecto (`.fragua/`), con ~10 archivos, y una copia que puede quedar vieja si no se ejecuta `update` (si se versiona en git, también para el equipo).
- Se cambia una dependencia (`fragua` en el `PATH`) por otra (`node` en el `PATH`), mucho más común pero no inexistente.
- Más superficie de instalador (`instalar.js`, `doctor.js`, plantillas) y una migración que reconoce el contenido generado antes.
- El modo `absoluto` escribe una ruta de la máquina en un archivo que no debe versionarse.

### Neutrales
- Lo que fallaba abierto sigue fallando abierto: Gemini, Codex y Windsurf se documentan como consultivos. El envoltorio ayuda solo si la herramienta usa un intérprete de comandos **[NV]**.
- La identidad automática de agentes de solo lectura sigue sin existir fuera de Claude Code; lo que cambia es que hay un mecanismo (`--agente`) y una vía manual (`FRAGUA_AGENTE` al lanzar la herramienta), y que el spike dirá qué herramientas lo permiten.
- `docs/ANFITRIONES.md` no sube ninguna fila a «probado»: sigue pendiente la prueba manual por herramienta.

## Qué no está resuelto y se declara

- El directorio de trabajo y el intérprete con que cada herramienta lanza el hook (**[NV]**).
- La semántica real de fallo con un script ausente (**[NV]**; los datos de la documentación guardada son: Cursor `failClosed`; Copilot CLI deniega ante un código distinto de 0 y deja pasar un tiempo agotado; Gemini, Codex y Windsurf solo bloquean con 2).
- Que el plugin de opencode se cargue con `import.meta.url` y pueda lanzar un proceso (**[NV]**, ya marcado en el código).
- Hooks por agente y su identidad: solo Copilot en VS Code y Kiro los documentan; ninguno entrega el nombre del agente en el evento según lo guardado.
- Doble evaluación si Cursor o Copilot leen la configuración de Claude de un proyecto que además tiene la de la otra herramienta (**[NV]**).
- La revisión de este ADR por el dueño y el cambio de la regla de conflicto de identidad (decisión D4 de la especificación).
