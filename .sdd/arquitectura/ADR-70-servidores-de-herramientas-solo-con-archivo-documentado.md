# ADR-70: Fragua escribe el servidor de herramientas solo donde la documentación fija el archivo, y protege el que sea dedicado

> Estado: propuesta  # propuesta | aceptada | obsoleta | reemplazada-por-ADR-XX
> Fecha: 2026-12-05
> Spec relacionada: 2026-12-05-herramientas-al-dia (REQ-002, REQ-003)
> Autor: Claude (falta la aceptación del dueño)

## Contexto

Varias herramientas ya documentan un archivo de proyecto para declarar servidores, con formas distintas (raíz anidada, orden en una lista, referencias a variables escritas de otro modo). Otras solo documentan un archivo de la persona. Ese archivo decide qué orden se arranca.

## Decisión

1. El dialecto de cada herramienta es un dato de su perfil, con fuente y fecha en `docs/COMPATIBILIDAD.md`. El instalador no tiene ramas por herramienta.
2. Se escribe solo en el proyecto y solo si la documentación oficial fija archivo y forma. Si no, se imprime el fragmento documentado y se dice que no está confirmado.
3. Nunca se escribe un secreto. Donde no consta cómo referir una variable en una cabecera, solo se escribe el transporte local (stdio).
4. Un archivo dedicado a declarar servidores (`.cursor/mcp.json`, `.devin/mcp_config.json` y su variante local) queda protegido frente al agente, como ya lo estaban los de Antigravity y Kiro.
5. No cambian de trato los archivos que ya eran editables: `.mcp.json` (decisión del dueño del 2026-11-29; ahora lo lee además GitHub Copilot) ni `opencode.json`, que es el archivo general de la herramienta.

## Alternativas consideradas

- **Escribir también en la carpeta personal.** Afecta a todos los proyectos de la persona; Fragua no lo hace sin que se pida.
- **Dejar `.cursor/mcp.json` editable.** Estaba en la lista de editables cuando ningún perfil lo describía. Al escribirlo Fragua, dejarlo abierto permite que el agente cambie la orden que la herramienta arranca. Si el dueño prefiere lo contrario, son tres líneas en `core/evidencia/guardian-reglas.js` y una exención en `tests/guardian-rutas-de-herramientas.test.js`.
- **Proteger `opencode.json`.** Cerraría también la desactivación de la extensión del guardián, pero la persona pide al agente que edite ese archivo para otras cosas. Queda para el dueño.

## Consecuencias

- Quien editaba `.cursor/mcp.json` a través del agente tiene que hacerlo a mano o con `FRAGUA_EDITAR_GUARDIAN=1`.
- En opencode, un agente con permiso de escritura puede desactivar la extensión del guardián desde `opencode.json`.
- Los dialectos salen de documentación publicada; ninguno se probó en la herramienta.

## Cuándo revisitar

Cuando una herramienta cambie su archivo, documente variables en cabeceras o separe la desactivación de extensiones del archivo general.
