# Verificación: quitar Fragua de un proyecto (`fragua desinstalar`)

> Estado: verificación sin aprobar. La spec sigue en borrador. Escrita por quien aplicó el plan de cierre; **no es una revisión independiente**.
> Corte del candidato: `c709142b` (rama `trabajo/cierre-beta1`), el commit sobre el que corrió la suite completa; los commits siguientes, hasta `4498c8d0`, solo tocan texto de documentos (comprobado con `git diff --stat`). Ese corte (T-04) lo fijó **provisionalmente un agente**; **está pendiente de la persona titular**, que debe anotarlo ella con su hash. Una orden general como «haz todo lo que necesites» no cuenta como esa decisión. Si cambia `core/instalacion/desinstalar.js` o el candidato, este archivo se rehace.
> Fecha: 2026-12-06. Equipo: Windows 11, Node 24.20. Sin Docker. Sin `npm install`.

## Qué se ejecutó

Primera ejecución: `node --test tests/quitar-fragua.test.js tests/desinstalar-formato-y-avisos.test.js` sobre `1712cbe3` (antecesor de `c709142b`): **14 pruebas, 14 pasan, 0 fallan, 0 omitidas**. Entre `1712cbe3` y `4498c8d0`, `core/instalacion/desinstalar.js` y esos dos archivos de pruebas no cambian (`git diff --stat` vacío); `desinstalar.js` tampoco ha cambiado desde `e07db4ed`.

Segunda ejecución: la suite completa (`node scripts/pruebas.mjs todo`) sobre `c709142b`, el corte del candidato, que incluye esos dos archivos: **8249 pruebas, 8199 pasan, 0 fallan, 0 canceladas, 44 saltadas, 6 por hacer**, 54 minutos, Windows 11, Node 24.20, sin Docker. Una segunda pasada completa sobre `9a20e846` (que añade solo texto de documentos y el sitio; no cambia `desinstalar.js` ni sus pruebas): 8250 pruebas, 8200 pasan, 0 fallan, 44 saltadas, 6 por hacer, 37 minutos, mismo equipo. Son dos pasadas sobre dos commits distintos: no son las tres seguidas sobre un mismo commit ni la corrida con Docker real de T-15.

## Criterios de la spec frente a lo ejecutado

| Criterio | Estado | Evidencia |
|---|---|---|
| CA-002-01 a CA-002-08 | **Tiene prueba** | `tests/quitar-fragua.test.js` cita cada criterio por su número |
| CA-002-10 a CA-002-14 | **Tiene prueba** | `tests/quitar-fragua.test.js` cita cada criterio por su número |
| CA-002-09 solo trabaja en el proyecto actual | **Sin prueba que lo cite** | No hay prueba con ese número; la lectura de `core/instalacion/desinstalar.js` (no sale del proyecto) no es una prueba |
| CA-001-01 a CA-001-06 exclusiones de Git al instalar | **No ejecutado aquí** | Los cubren otras suites; no se ejecutaron en esta verificación de desinstalación |

## No verificado

- Una desinstalación real en un equipo con una instalación hecha por una versión anterior.
- CA-002-09 con una prueba propia (hoy solo lectura del código).
- Linux y macOS: solo se ejecutó en Windows.
- Que `fragua desinstalar` deje el árbol de archivos igual que antes de instalar en todas las herramientas: lo comprueba la prueba de CA-002-02 en un proyecto limpio, no en proyectos reales.
