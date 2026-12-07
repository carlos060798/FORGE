# Verificación: los documentos de la beta dicen lo que la beta hace

> **Autoevaluación de Claude, sin revisión independiente.** La especificación está en borrador y sin aprobar; ninguna persona ha revisado estos textos.

## Criterios y cómo se comprobaron

| Criterio | Cómo | Resultado |
|---|---|---|
| CA-001-01, CA-001-02 y CA-001-05 | `tests/documentos-al-dia-beta.test.js`: cabecera, órdenes de instalación y de terminal, identificadores y marcas de la lista de problemas | Pasan. Son búsquedas por patrones |
| CA-001-03 | La prueba pasa al guardián, como texto, la escritura de cada archivo que la entrada GU-3 declara editable o protegido | Pasa |
| CA-001-04 | La prueba pasa a la validación de rutas del ciclo cada archivo que la entrada C-4 declara | Pasa |
| CA-002-01 | La prueba busca en la página de estado las cifras y los commits | Pasa. **La prueba no mide nada:** las cifras sobre `f6e56c4` (Windows y contenedor Linux) las midieron la sesión que coordina y la revisión por agentes, no este cambio; las de Docker real, sobre `4b8d66c`, constan en `docs/PRUEBAS-EN-LINUX.md` |
| CA-003-01 a CA-003-03 | La prueba lee la lista de publicación, el inventario, la introducción, el registro de cambios, las frases sobre Windows 10 y el estado de cada decisión | Pasan. Una frase dicha de otra forma no la encuentra |
| CA-004-01 y CA-005-01 | La prueba comprueba que la declaración de lo no hecho y la tabla de puertas están escritas | Pasan. Que el resumen sea fiel no lo mide una prueba |

## Qué se repasó en la lista de problemas conocidos

Se leyó entrada por entrada contra el código del árbol que parte de `c99422e`. En esa lista, «comprobado» o «leído» el 2026-12-05 señala lo que se volvió a mirar; **lo demás conserva su evidencia anterior y no se ha repetido**. En particular no se repitió nada con Docker real, con un modelo, con una herramienta de código ni contra una plataforma externa.

## Lo que la fase de calidad y plataformas (F7) no hizo

- La función `main` de `guardian/pre-tool-guard.js` y `cmdDoctor` de `cli/comandos/doctor.js` **siguen sin partir ni caracterizar**: 393 y 440 líneas en `c99422e` (370 y 464 en `a6bf370`). El motivo del aplazamiento que recoge la revisión por agentes: otra rama de desarrollo toca esos archivos.
- `core/evidencia/guardian-reglas.js` pasó de 1797 líneas (`a6bf370`) a 3339 (`c99422e`).
- Tipado estricto: la línea base bajó de 918 a 905 errores.
- macOS: hay un trabajo de integración continua que no bloquea y **no se ha ejecutado nunca**.
- Linux: medido solo en un contenedor, sin Docker dentro; la integración continua no se ha comprobado sobre la beta.

## Puerta del consejo final

> **Revisión por agentes (Claude). No es una aprobación del dueño ni una revisión humana independiente.** Se resume por rol; los informes completos no forman parte del repositorio.

Fecha: 2026-12-05. Los veredictos de Dueño de producto, Arquitecto, Líder técnico y Documentador salen del acta de la revisión, que evaluó el commit `f6e56c4`. Los de Seguridad y Líder de producto los comunicó la sesión que coordina; quien escribe esta tabla no leyó sus informes.

| Rol | Veredicto | Motivo o reserva | Estado al escribir esto |
|---|---|---|---|
| Seguridad | Pasa tras corregir la regresión de la tercera ronda del guardián | La corrección entró en la cuarta ronda | La cuarta ronda **no tiene revisión independiente** |
| Líder de producto | Sin bloqueantes | — | — |
| Dueño de producto | Pasa con reservas | La fase F7 quedó a medias, la puerta no estaba registrada y los pasos del dueño siguen pendientes | La puerta queda registrada aquí; lo demás sigue pendiente |
| Arquitecto | Pasa con reservas | Decisiones de arquitectura en propuesta, y una exigencia de revisión que el modo clásico pasaba por alto | La corrección del modo clásico se hace en otra rama; no verificada aquí |
| Líder técnico | No pasaba en `f6e56c4` | La copia pública no pasaba sus propias pruebas | En corrección en otra rama; no verificado aquí ni juzgado de nuevo |
| Documentador | No pasaba en `f6e56c4` | La lista de problemas conocidos describía otra versión y daba instrucciones falsas | Lo corrige este cambio; **no juzgado de nuevo** |

Con esta tabla **no queda declarada la publicación**: antes de publicar faltan la pasada completa sobre el árbol final y sobre la copia que se publique, y los pasos del dueño de [RELEASE-CHECKLIST.md](../../../RELEASE-CHECKLIST.md).

## Pruebas y comprobaciones ejecutadas

El 2026-12-05, en Windows 11, en la rama de este cambio (parte de `c99422e`), un archivo cada vez con `--test-concurrency=1` y con Docker inalcanzable a propósito:

- Antes de cambiar los documentos, las 12 comprobaciones de `tests/documentos-al-dia-beta.test.js` fallaban cada una por lo que describe.
- Después: 45 archivos de pruebas de documentos, portadas, paquete, copia pública, garantías y los que sirven de evidencia a una entrada: 902 pruebas, 899 pasan, **1 falla**, 2 por hacer, 0 saltadas.
- La que falla es `CA-001-02` de `tests/solo-la-orden-fragua.test.js`: busca el texto `sdd-es` en la ayuda y lo encuentra dentro de `/sdd-especificar`, una línea de `cli/index.js` que ya estaba en `c99422e`. Este cambio no toca el programa ni esa prueba; queda **abierta**.
- `tests/proveedores-conformidad.test.js`, citada por la lista de problemas: 81 pruebas, 62 pasan, 0 fallan, 19 saltadas.
- `npm run typecheck`, `npm run estilo`, `node scripts/generar-skills.mjs --verificar` y `node scripts/generar-anfitriones.mjs --verificar`: código 0.
- `npm run emular` no se ejecutó: no cambia la instalación.

En `tests/consistencia-cifras.test.js`, la comprobación de la fecha de la lista de problemas y de la guía de migración aceptaba solo días de octubre de 2026; ahora acepta cualquier fecha igual o posterior a la que ya exigía.

## Límites

- No se ejecutó la suite completa ni la rápida, ni Docker: solo los archivos de prueba que leen documentos o que sirven de evidencia a una entrada.
- Las comprobaciones de la guía de migración son en su mayoría de octubre y no se repitieron sobre la beta; sus números de línea pueden haberse movido.
- `docs/ANFITRIONES.md` no se tocó (lo edita otra rama): su línea sobre la plataforma sigue nombrando Windows 10 y 11 como ámbito de la página.
- Una corrección de código que entre después puede dejar atrás una entrada o una cifra.
