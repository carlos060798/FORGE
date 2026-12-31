# Especificación: comprobar cuando el asistente dice que ha terminado

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-29
> Origen: comparación con herramientas para programadores, brecha 5.

> **Aviso.** Los cambios se aplican por encargo expreso antes de que esta especificación se apruebe. El dueño decide si se conservan, se cambian o se deshacen.

## 1. Contexto y motivación

El asistente dice «terminé» y la persona tiene que acordarse de comprobarlo. Claude Code y Codex documentan un gancho de fin de turno (`Stop`) que puede devolverle el trabajo con un motivo.

Documentación leída el 2026-12-30: <https://code.claude.com/docs/en/hooks> y <https://learn.chatgpt.com/docs/hooks>.

## 2. Requisitos y criterios de aceptación

### RF-001 Devolver lo que no está bien y no molestar con lo demás

- **CA-001-01** Sin cambios en el código desde la última vez no se ejecuta nada. Un documento no cuenta.
- **CA-001-02** Con el cambio demostrado no dice nada y no lo repite.
- **CA-001-03** Si las pruebas fallan o no demuestran el cambio, devuelve el trabajo con el motivo.
- **CA-001-04** Cuenta también lo que el asistente ya guardó en git durante el turno.
- **CA-001-05** Con subagentes trabajando todavía, espera.
- **CA-001-06** Solo se devuelve por lo que dicen las pruebas; lo que no se sabe no es un fallo ni un éxito.

### RF-002 Nunca un bucle

- **CA-002-01** Tras tres devoluciones seguidas para y decide la persona, diga lo que diga la herramienta sobre si el turno continúa.
- **CA-002-02** Terminar otra vez sin tocar nada cuenta como devolución y no vuelve a ejecutar. Una pregunta suelta no se devuelve.
- **CA-002-03** Un éxito reinicia la cuenta.
- **CA-002-04** La misma parada avisada dos veces se comprueba una.

### RF-003 Cuando no se puede comprobar

- **CA-003-01** Lo dice, una vez por cambio, sin devolver el trabajo ni darlo por bueno, y sin probar en el equipo en lugar de en Docker.
- **CA-003-02** Tiene un límite de tiempo menor que el de la herramienta.
- **CA-003-03** Sin git lo dice y no ejecuta nada.

### RF-004 Solo lo autorizado

- **CA-004-01** Un repositorio que trae el gancho no lo activa: el permiso está fuera del proyecto y firmado.
- **CA-004-02** Lo activa una persona, en su terminal y con un código. Un agente tampoco puede quitarlo.
- **CA-004-03** Probar en el equipo exige además una especificación aprobada con `pruebas_en: equipo`, y antes se avisa de lo que supone.
- **CA-004-04** Si después cambia la configuración, o en el equipo la orden de pruebas o la especificación, no ejecuta y lo dice.

### RF-005 Instalar, ver y quitar

- **CA-005-01** Se pone y se quita sin tocar los ganchos ni los ajustes de la persona.
- **CA-005-02** Un archivo que no se entiende no se toca, y entonces no queda activado.
- **CA-005-03** Volver a registrar el guardián no lo quita.
- **CA-005-04** `doctor` dice si está activado, dónde, y si alguna vez se ejecutó.
- **CA-005-05** `desinstalar` lo quita con su permiso.

### RF-006 La orden que lanza la herramienta

- **CA-006-01** Contesta siempre un JSON y sale con 0: un fallo suyo no detiene ni alarga el turno.
- **CA-006-02** De punta a punta devuelve un cambio sin una prueba que lo demuestre y calla cuando la tiene.
- **CA-006-03** `init` y `update` no lo activan solos ni desde un asistente.

## 3. Decisiones

- **Apagado por defecto.** Ejecuta las pruebas varias veces por turno y cada devolución gasta uso del asistente.
- **En Claude Code, en el archivo personal (`.claude/settings.local.json`).** Lleva una ruta de este equipo. Codex solo documenta un archivo por proyecto.
- **La cuenta se guarda antes de contestar.** Si no se puede guardar, no se devuelve nada.
- **Con `update` solo cambia esto**, sin actualizar lo demás.

## 4. Fuera de alcance

- Otras herramientas: se añaden con un dato en su perfil cuando se lea su documentación.
- Copias de trabajo aparte (`git worktree`): cada carpeta se activa por separado.
