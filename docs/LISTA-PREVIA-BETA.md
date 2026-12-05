# Lista previa a publicar la beta 5.0.0-beta.1

> Tipo: Estado · Fecha: 2026-12-02 · Árbol: rama `tmp/plugin` (desde `tmp/integracion`) · Nada de esto se publicó
> Resume lo que queda por cumplir. El procedimiento y los seis criterios B1 a B6 están en [RELEASE-CHECKLIST.md](https://github.com/carlos060798/FORGE/blob/main/RELEASE-CHECKLIST.md); este documento solo dice dónde está cada uno hoy y quién lo hace.

| Requisito | Estado hoy | Quién | Cómo se cierra |
|---|---|---|---|
| **Validación oficial del plugin** | **Hecho con avisos.** `claude plugin validate .` con Claude Code 2.1.333 (2026-12-02): pasa; el servidor MCP aparecía duplicado y se corrigió | agente | Repetirlo en el commit que se publica |
| Avisos que quedan del validador | `CLAUDE.md` en la raíz (de contribuidores), icono ausente, sin línea de instalación en el README, hosts de red sin declarar | dueño | Decidir icono y línea de instalación al crear el marketplace; los otros dos son consejos |
| Carga real desde un marketplace | **Sin probar.** El validador no instala | dueño | `/plugin marketplace add` y `/plugin install fragua` en un Claude Code limpio, tras publicar |
| **B1 Integración continua en verde** | **Sin verificar desde aquí.** La última conocida estaba en rojo y la CI de Linux nunca ha estado verde | dueño | Leer los logs del run rojo, corregir, esperar las seis comprobaciones |
| B2 Suite con 0 fallos en tres pasadas | **No cumplido.** Los barridos del 2026-12-02 dieron fallos de carga en una sola pasada | dueño o agente | Tres pasadas seguidas en un equipo sin otra carga |
| B3 Tareas reales con tasa de éxito | **Sin medir** | dueño | Lista fija de tareas con un modelo real y tope de gasto |
| B4 Gasto dentro del 5 % del facturado | **Sin medir** | dueño | Clave solo para esto, contraste con la consola del proveedor |
| B5 Revisión independiente sin hallazgos altos | **Sin hacer** sobre las correcciones posteriores a la cuarta | dueño | Un revisor que no escribió esas correcciones |
| B6 Cero errores de tipos | **Hecho en local** (`npm run typecheck`, 0 errores el 2026-12-02); la CI sin ejecutar | agente | Que el job `tipos` salga verde |
| **Prueba manual F5 en otra herramienta** | **Guion listo, sin ejecutar** | dueño | [PRUEBA-MANUAL-F5.md](PRUEBA-MANUAL-F5.md), unos 15 minutos |
| Titular de la licencia | `LICENSE`, `GOVERNANCE.md`, el plugin y el paquete nombran a «Carlos Danilo Angarita» (MIT, 2026) | dueño | Hecho: confirmado por el dueño el 2026-12-03 |
| Nombre en npm | `npm view fragua` responde 404 el 2026-12-02: el nombre está libre | dueño | Publicarlo cuando lo decidas; nada garantiza que siga libre |
| Aprobación de las especificaciones | Ninguna aprobada | dueño | Ratificar por lotes las implementadas |

Qué no cambia esta lista: publicar, crear el marketplace y fijar la versión siguen siendo decisiones del dueño. Una casilla no cuenta como cumplida porque un agente lo diga: cuenta con la evidencia que enlaza el criterio.
