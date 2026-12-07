# Casos de uso y proyectos a los que aplica

> Tipo: Explicación
> Última revisión: 2026-12-06
> Para quien decide si probarlo. Fragua es una beta experimental: las herramientas objetivo son Claude Code y Codex CLI en Windows 10 u 11, las demás son experimentales o no se han probado en una sesión real, y está pensada para quien ya usa una de ellas en una terminal. Ningún caso de esta página está medido con un modelo real. A qué personas va dirigido y con qué evidencia: `PUBLICO-OBJETIVO.md` (documento interno, no publicado). Lo que no remite a una ejecución registrada es encaje por diseño, no experiencia.

## A qué proyectos aplica hoy

| Tipo de proyecto | Encaje (por diseño) | Por qué |
|---|---|---|
| Servicio o API en JavaScript o TypeScript con pruebas | Alto | Lenguaje del ciclo; con modelo real solo hay ejecuciones sueltas en tareas pequeñas, anteriores a esta versión, que no son una medición |
| Biblioteca o utilidad en Python con `requirements.txt` y pytest | Alto | Cubierto. La imagen aislada instala solo `requirements.txt`: lo que incluya con `-r` o `-c` no se resuelve |
| Servicio en Go con `go test` | Alto | Cubierto por el ciclo; con modelo real, lo mismo que la primera fila |
| Proyecto pequeño o mediano | Alto | El plan recibe un mapa de hasta 200 archivos y el índice de recuperación admite hasta 3 000: más allá, lo que ve el modelo es parcial |
| Interfaz web con pruebas unitarias | Medio | El código se prueba; las pruebas en navegador solo se piden al modelo |
| Página web estática | Camino aparte | No se ejecuta nada: se lee y se comprueba ([CAMINO-LIGERO.md](CAMINO-LIGERO.md)) |
| Monorepo | Bajo | El lenguaje y las dependencias se detectan en la raíz |
| Rust | Solo sin aislamiento | Hay ejecutor en el modo clásico, que corre en tu equipo y hay que pedirlo; el ciclo aislado no tiene imagen |
| Java, C#, Ruby, PHP y otros | No | El ciclo no empieza y el modo clásico tampoco tiene ejecutor: la orden se detiene |
| Proyecto con secretos en archivos de nombre poco corriente | Riesgo | Se vetan por nombre y formato; un nombre inesperado llega al modelo |
| Repositorio ajeno que no conoces | No recomendado | Las defensas reducen el riesgo, no lo eliminan: el núcleo del sistema es compartido y preparar las dependencias usa red |

«Alto» quiere decir que el diseño lo cubre y que hay pruebas automáticas; no que se haya medido una tasa de éxito. Probar en tu equipo (`pruebas_en: equipo`, lo que proponen las especificaciones nuevas) no se ha usado nunca con un modelo real.

## Casos concretos

Son usos para los que Fragua tiene órdenes; salvo que se diga, ninguno se ha probado con personas ajenas al proyecto.

### Añadir una función a un servicio existente con pruebas

Especificar, aprobar en una terminal, planificar, crear tareas (con `parte_de_codigo_existente` donde toque y `no_cambiar` para las pruebas que no deben romperse) e implementar. Otro rol escribe las pruebas nuevas y el implementador no puede tocarlas. Recorrido: [PRIMEROS-15-MINUTOS.md](PRIMEROS-15-MINUTOS.md).

### Comprobar un repositorio sin gastar

`fragua verificar --registrar` ejecuta las pruebas aisladas (exige Docker) y añade a la cadena de evidencia un eslabón firmado con una clave local de tu equipo, que no se puede comprobar en otro equipo ni sirve de prueba ante un tercero ([cadena-de-evidencia.md](cadena-de-evidencia.md)). Puede servir antes de confirmar cambios o en una revisión.

### Dejar que otro agente use el aislamiento

El servidor de herramientas con el perfil `verificacion` expone solo la comprobación: otro cliente puede pedir un veredicto sin poder escribir ni gastar ([servidor-mcp.md](servidor-mcp.md), [mcp-verificar.md](mcp-verificar.md)). Comprobado sin modelo con Codex CLI 0.172.0 y Gemini CLI 0.71.1; con otros clientes, no.

### Automatizar desde un programa

La API HTTP local, con credencial, permite lanzar tareas, consultar su estado y decidir pausas con las mismas comprobaciones que la orden; no lanza en tu equipo, sin aislamiento, tareas que lleguen en una petición ([api-http.md](api-http.md)). Probada con pruebas automáticas, no en un uso real.

### Traer un proyecto de Spec Kit u OpenSpec

`fragua import` lee sus formatos y `fragua export` hace el camino inverso ([referencia-cli.md](referencia-cli.md)). La intención es que Fragua pueda usarse como capa de verificación junto a otro método de especificación; con proyectos reales de esos formatos, no verificado.

### Enseñar ingeniería de software con IA

El recorrido hace visible lo que un curso quiere enseñar: criterios comprobables, aprobación explícita, pruebas antes que código, veredicto por ejecución y tope de gasto. La fricción: una clave de proveedor por alumno, que se paga aparte, y Docker si se quiere aislamiento. No se ha probado en ningún aula.

## Qué resuelve y qué no

**Lo que el código intenta, con pruebas automáticas que lo cubren:** que el modelo no sea su propio juez; que el código generado no corra en tu equipo, solo si eliges `pruebas_en: docker` (lo que proponen las especificaciones nuevas es probar en tu equipo, sin aislamiento); que el gasto de una sesión tenga un tope, que es una estimación propia no contrastada con una factura y no cubre las tareas que no son de código; que un repositorio ajeno no pueda redirigir tu clave, subir tu tope ni fabricar un estado ya verificado.

**Reduce, no elimina:** los errores del modelo. No detecta que un modelo se equivoque; hace que el error no pase **si las pruebas son buenas**, y mide en parte si lo son.

**No resuelve:** la corrección más allá de las pruebas; proyectos grandes o en otros lenguajes; trabajo en equipo con varios aprobadores; uso sin terminal; que quien no programa construya algo sin ayuda.
