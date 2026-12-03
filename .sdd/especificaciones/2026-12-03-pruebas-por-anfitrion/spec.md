# Especificación: pruebas por anfitrión (simuladas y con las herramientas instaladas)

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-03
> Relacionada con: specs `2026-12-03-instalador-invertido`, `2026-12-03-hooks-y-guardian-neutrales` y `2026-12-03-antigravity-y-mcp`; evaluación de agnosticismo del 2026-12-02 (§3 y §4, punto 5)

## 1. Contexto y motivación

Las instalaciones emuladas comprobaban archivos y órdenes, no que lo registrado decidiera como cada herramienta espera, y ninguna herramienta distinta de Claude Code había leído nunca lo instalado.

## 2. Objetivo

Cada herramienta con guardián tiene una prueba que ejecuta la orden **que quedó registrada** en su archivo con eventos de la forma que su documentación describe. Con las herramientas que estén instaladas en la máquina se comprueba además, sin consumir modelo, que descubren lo instalado; con las que estén autenticadas, una prueba corta del hook.

## 3. Requisitos y criterios de aceptación

### Requisito 001: simulación por anfitrión

- **CA-001-01** Para cada herramienta con guardián, la orden registrada bloquea leer `.env` por la terminal, bloquea escribir `.env` y deja pasar una orden inofensiva, con el veredicto leído como lo lee la herramienta.
- **CA-001-02** Una herramienta nueva con guardián no puede quedar sin caso (una prueba lo exige).
- **CA-001-03** Lo declarado para el servidor MCP arranca el servidor de Fragua y lista la herramienta del perfil de verificación.

### Requisito 002: herramientas reales instaladas (sin modelo)

- **CA-002-01** Con cada herramienta instalada y autenticada o no, se comprueba con órdenes de solo lectura qué descubre (skills, servidor MCP, hooks) y qué aprobación pide, en un proyecto y unas carpetas de configuración temporales.
- **CA-002-02** Solo si la herramienta ya está autenticada: una prueba corta de que el hook se dispara y bloquea leer un `.env` falso. Sin credenciales ni salidas con secretos guardadas.
- **CA-002-03** Lo que no se pudo probar queda dicho.

## 4. Fuera de alcance

Iniciar sesión en ninguna herramienta, aprobar hooks en nombre de la persona o usar las opciones que saltan la confianza; instalar herramientas que no estén en la máquina.
