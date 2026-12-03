# Verificación: 2026-12-04-la-orden-fragua-disponible

Fecha: 2026-12-04. Escrita por quien implementa (sin revisión independiente). Windows 11, Node 24; Linux no verificado.
Rojo: commit `cf656db`. Prueba: `tests/orden-fragua.test.js`.

| Criterio | Estado | Prueba o motivo |
|---|---|---|
| CA-001-01 | Cumplido para los guiones; en una herramienta real **no verificado** | «bin/fragua es un guion…», «el guion arranca la CLI…» (con `sh`), «bin/fragua.cmd arranca la CLI». Que la herramienta ponga `bin/` en su PATH se apoya en su documentación |
| CA-002-01 | Cumplido | «sin la orden, init y doctor dicen qué pasa…», «un servidor MCP declarado con esa orden se nombra» |
| CA-002-02 | Cumplido | «con la orden en el PATH no hay aviso» |
| CA-003-01 | Cumplido con una copia del paquete en `node_modules`; que cada herramienta lance el servidor desde la raíz: no verificado | «instalado solo en el proyecto, se declara con una ruta relativa…» |
| CA-003-02 | Cumplido | «un node_modules/fragua del proyecto que no es el que se está ejecutando no se declara» |

## Pruebas existentes cambiadas, y por qué

- `tests/doctor-instalacion.test.js` (CA-D05, «una instalación limpia no tiene avisos de ruido»): su entorno no tenía la orden que lo instalado llama. Ahora el aviso es cierto y accionable; la prueba pone en el PATH la orden del paquete. La exigencia (ningún aviso de ruido) no cambia.
- `tests/salidas-honestas.test.js` («el cierre dice Fragua»): buscaba el nombre antiguo en toda la salida, y el aviso nuevo imprime la carpeta del paquete, que en este equipo lo contiene. Se excluye esa ruta antes de buscar.

## No hecho

- Resolver las llamadas por nombre cuando Fragua está solo en el `node_modules` del proyecto.
- Probar el complemento instalado de verdad, en cualquier sistema.
