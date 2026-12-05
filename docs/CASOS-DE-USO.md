# Casos de uso y proyectos a los que aplica

> Tipo: Explicación
> Última revisión: 2026-12-03
> Para quien decide si adoptarlo. A qué personas va dirigido y con qué evidencia: [PUBLICO-OBJETIVO.md](PUBLICO-OBJETIVO.md). Lo que no remite a una ejecución registrada es encaje por diseño, no experiencia.

## A qué proyectos aplica hoy

| Tipo de proyecto | Encaje | Por qué |
|---|---|---|
| Servicio o API en JavaScript o TypeScript con pruebas | Alto | Lenguaje del ciclo aislado; hay ejecuciones registradas con modelo real en tareas pequeñas |
| Biblioteca o utilidad en Python con `requirements.txt` y pytest | Alto | Cubierto. La imagen aislada instala solo `requirements.txt`: lo que incluya con `-r` o `-c` no se resuelve |
| Servicio en Go con `go test` | Alto | Cubierto |
| Proyecto pequeño o mediano | Alto | El plan recibe un mapa de hasta 200 archivos y el índice de recuperación admite hasta 3 000: más allá, lo que ve el modelo es parcial |
| Interfaz web con pruebas unitarias | Medio | El código se prueba; las pruebas en navegador solo se piden al modelo |
| Página web estática | Camino aparte | No se ejecuta nada: se lee y se comprueba ([CAMINO-LIGERO.md](CAMINO-LIGERO.md)) |
| Monorepo | Bajo | El lenguaje y las dependencias se detectan en la raíz |
| Rust | Solo sin aislamiento | Hay ejecutor en el modo clásico, que corre en tu equipo y hay que pedirlo; el ciclo aislado no tiene imagen |
| Java, C#, Ruby, PHP y otros | No | El ciclo no empieza y el modo clásico tampoco tiene ejecutor: la orden se detiene |
| Proyecto con secretos en archivos de nombre poco corriente | Riesgo | Se vetan por nombre y formato; un nombre inesperado llega al modelo |
| Repositorio ajeno que no conoces | No recomendado | Las defensas reducen el riesgo, no lo eliminan: el núcleo del sistema es compartido y preparar las dependencias usa red |

## Casos concretos

### Añadir una función a un servicio existente con pruebas

Especificar, aprobar en una terminal, planificar, crear tareas (con `parte_de_codigo_existente` donde toque y `no_cambiar` para las pruebas que no deben romperse) e implementar. Otro rol escribe las pruebas nuevas y el implementador no puede tocarlas. Recorrido: [PRIMEROS-15-MINUTOS.md](PRIMEROS-15-MINUTOS.md).

### Comprobar un repositorio sin gastar

`fragua verificar --registrar` ejecuta las pruebas aisladas y añade un eslabón firmado a la cadena de evidencia ([cadena-de-evidencia.md](cadena-de-evidencia.md)). Sirve antes de confirmar cambios o en una revisión.

### Dejar que otro agente use el aislamiento

El servidor de herramientas con el perfil `verificacion` expone solo la comprobación: otro cliente puede pedir un veredicto sin poder escribir ni gastar ([servidor-mcp.md](servidor-mcp.md), [mcp-verificar.md](mcp-verificar.md)).

### Automatizar desde un programa

La API HTTP local, con credencial, permite lanzar tareas, consultar su estado y decidir pausas con las mismas garantías que la orden ([api-http.md](api-http.md)).

### Traer un proyecto de Spec Kit u OpenSpec

`fragua import` lee sus formatos y `fragua export` hace el camino inverso ([referencia-cli.md](referencia-cli.md)). Fragua puede usarse como capa de verificación junto a otro método de especificación.

### Enseñar ingeniería de software con IA

El recorrido hace visible lo que un curso quiere enseñar: criterios comprobables, aprobación explícita, pruebas antes que código, veredicto por ejecución y tope de gasto. La fricción: Docker y una clave de proveedor por alumno.

## Qué resuelve y qué no

**Resuelve con código:** que el modelo no sea su propio juez; que el código generado no corra en tu equipo mientras el ciclo aislado esté activo; que el gasto de una sesión tenga tope; que un repositorio ajeno no pueda redirigir tu clave, subir tu tope ni fabricar un estado ya verificado.

**Reduce, no elimina:** los errores del modelo. No detecta que un modelo se equivoque; hace que el error no pase **si las pruebas son buenas**, y mide en parte si lo son.

**No resuelve:** la corrección más allá de las pruebas; proyectos grandes o en otros lenguajes; trabajo en equipo con varios aprobadores; uso sin terminal.
