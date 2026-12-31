# Verificación: cambios «aplicables ya» de la ronda Fragua 2.0

> Estado de la especificación: borrador, **sin aprobar**. Los cambios se aplicaron antes de aprobarla; el dueño decide si se conservan.
> Fecha: 2026-12-08. Cada prueba se escribió antes del cambio y se vio fallar.

| Criterio | Prueba | Rojo antes del cambio | Verde después |
|---|---|---|---|
| CA-001-01 | `tests/contrato-publico.test.js` (veredictos del código, mapa, fila del LEEME, copias congeladas) | 3 fallos sin la lista exportada; 4 con la lista y los esquemas viejos | 39 de 39 |
| CA-001-02 | `tests/aprobar-estados-no-validos.test.js` | 4 de 7 fallan (valor suelto y lista: aviso equivocado; nulo: error sin tratar; JSON roto: «bórralo») | 7 de 7 |
| CA-001-03 | `tests/decisions-solo-paquete.test.js` | el módulo del proyecto se cargó (centinela escrito) | 1 de 1 (y las 2 de `decisions-agente-neutral`) |
| CA-001-04 | `tests/mcp-rutas-protegidas.test.js` | 3 de 3 fallan: escribió y leyó la ruta protegida, y escribió con la lista ilegible | 3 de 3 |
| CA-001-05 | `tests/textos-verdad-docs.test.js`, bloque AY-05 | 3 de 4 fallan (9 archivos con frases, 4 históricos sin aviso, mensajes de la exportación) | 4 de 4 |
| CA-001-06 | `tests/ui-arranque.test.js` | 6 de 6 fallan (puertos no válidos aceptados o con traza, título antes de escuchar, el fallo del navegador tumbaba el proceso) | 6 de 6 |
| CA-001-07 | `tests/sospecha-conteo.test.js`, bloque AY-11 | 1 fallo: «quitarEspacios(…)» se acusaba | 8 de 8 |

Límites:

- La prueba del navegador vacía `PATH` para que falle la apertura; no prueba un navegador real.
- La lista de frases de AY-05 es cerrada: una promesa escrita con otras palabras no la detecta.
- No se probó en Linux ni en macOS.
