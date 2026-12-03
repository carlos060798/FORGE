# Especificación: Windows primero

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-11-30
> Relacionada con: ADR-43 (alcance de esta versión: Windows y español, propuesta)

## 1. Contexto y motivación

ADR-43 (propuesta) declara que en esta versión la única plataforma admitida es Windows 10 y 11 con Node 20 o superior. Eso obliga a dos cosas: que lo que se promete en Windows se haya probado ahí, y que los defectos propios de Windows se corrijan antes que cualquier otro. Una auditoría de solo lectura (2026-11-30, `fragua` desde el paquete del repositorio, en una carpeta temporal con espacios y una eñe en el nombre) encontró dos defectos reales.

## 2. Defectos hallados

- **W-01 `config set` no funciona con finales de línea de Windows.** El archivo `.sdd/sdd.config.yaml` se instala con CRLF cuando el repositorio se clonó en Windows con la conversión de finales de línea activa. `yamlSet` parte el texto por `\n`, deja una `\r` al final de cada línea y su expresión para la subclave no la acepta: para una clave de dos niveles como `presupuesto.tope_usd` responde «No se pudo actualizar». `config get` ya lee CRLF (fase 2B), pero `config set` y `config show <sección>` no.
- **W-02 el consejo para definir una variable es de Linux.** `fragua doctor` dice «Solución: export ANTHROPIC_API_KEY=...», que en PowerShell y en `cmd` no funciona. (Reportado, no corregido aquí: `claude-hooks/context-manager.js` repite `export FORGE_BUDGET_BLOCK_USD=…` en sus mensajes de tope de gasto; ese archivo es de otro bloque de trabajo.)

## 3. Requisitos y criterios de aceptación

### Requisito 001: `config` entiende los finales de línea de Windows

- **CA-001-01** `fragua config set presupuesto.tope_usd 1` sobre un archivo con CRLF cambia el valor y devuelve éxito.
- **CA-001-02** El archivo resultante conserva CRLF en todas sus líneas (no queda una mezcla de CRLF y LF) y no cambia nada más que esa línea.
- **CA-001-03** Con un archivo LF el comportamiento no cambia (el archivo sigue siendo LF).
- **CA-001-04** `fragua config show <sección>` no imprime caracteres `\r` sobrantes.
- **CA-001-05** Todo lo anterior funciona en una carpeta cuya ruta tiene espacios y caracteres no ASCII.

### Requisito 002: el consejo para definir una variable es el de la plataforma

- **CA-002-01** Existe una función que, dado el nombre de la variable y la plataforma, devuelve la forma de definirla: en Windows `$env:NOMBRE="..."` para la sesión de PowerShell y `setx NOMBRE "..."` para las terminales nuevas; en el resto, `export NOMBRE=...`.
- **CA-002-02** `fragua doctor` usa esa función en su consejo de «clave no definida»: en Windows no dice `export`.

## 4. Fuera de alcance

Linux es experimental y macOS no se prueba (ADR-43); por eso no se añaden pruebas de esas plataformas. No se cambia `claude-hooks/` ni los textos del guardián.

## 5. Qué no se puede probar aquí

Una ruta de más de 260 caracteres (el intérprete de comandos del equipo de pruebas no pudo ni entrar en la carpeta), Docker Desktop apagado de verdad y cualquier otra edición de Windows distinta de la del equipo del dueño.
