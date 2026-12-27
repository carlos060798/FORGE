# ADR-90 — Con qué navegador se comprueban las pantallas

Estado: propuesta (decidida por delegación, informe 540, 2026-12-09; falta la aceptación humana, J-01). La delegación eligió la opción A (Chromium ya instalado, sin dependencia). No se implementa en beta.2 y nada está implementado: hasta entonces la salida dice «sin comprobar», nunca «pasa».
Fecha: 2026-12-09

## Contexto

Sin navegador, «diseno comprobar» deja «sin comprobar» el desborde a 360 y 390 px (M11) y parte del contraste, y no existen la puerta de pantalla (E5-06), las capturas con la marca «la vi» (E5-08) ni la comparación con el boceto (D2-10). El dueño aceptó en principio un navegador ya instalado y sin dependencia nueva.

## Opciones

| Opción | A favor | En contra |
|---|---|---|
| A. Navegador de la familia Chromium ya instalado (Edge, Chrome o Chromium), sin interfaz, manejado por su protocolo de depuración por tubería | sin dependencias; Edge viene con Windows | hay que escribir y mantener un cliente corto; sin navegador no se comprueba |
| B. Playwright o Puppeteer | probados, con más navegadores | dependencia y descarga de cientos de MB; contra la regla de dependencias |
| C. El navegador del anfitrión (herramientas del asistente) | nada que instalar | no se puede repetir sin modelo; distinto en cada anfitrión |
| D. Seguir solo leyendo el código | nada | las puertas de pantalla no se pueden cumplir |

## Decisión propuesta

La opción A.

- **Búsqueda:** una ruta que la persona configure fuera del proyecto o, si no, las rutas habituales de Edge, Chrome y Chromium. El proyecto no puede elegir qué ejecutable se lanza.
- **Entrada no confiable:** la página ejecuta HTML y código escritos por un modelo. Perfil temporal vacío, la caja de arena del navegador puesta, sin acceso a la red, tope de tiempo por página y solo archivos de dentro del proyecto. Si alguna de estas condiciones no se puede garantizar, no se lanza.
- **Contrato:** el que ya existe en `core/diseno/desborde.js` (un medidor que se inyecta). Después, las capturas a 360 y 1280 px y la existencia de los elementos numerados del boceto.
- **Honestidad:** sin navegador, con un fallo o con una respuesta rara, «sin comprobar». Nunca «pasa» sin medición. Las pruebas que lo necesiten se saltan con su motivo, y una prueba saltada no cuenta como puerta pasada.

## Antes de implementarlo

Comprobar en Windows, Linux y macOS que se puede arrancar sin red y por tubería con las versiones mínimas de Node del paquete; confirmar que una página oculta por estilos hace fallar la prueba de pantalla; y que el aislamiento del navegador no obliga a quitar su caja de arena en contenedores (si obliga, allí queda «sin comprobar»).

## Consecuencias

Quien no tenga navegador sigue como hoy. Firefox y Safari quedan sin cubrir.
