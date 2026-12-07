# Verificación: la protección no se baja sin una persona

> **Autoevaluación de Claude, sin revisión independiente.** Fecha: 2026-12-05 · Spec en **borrador**, sin aprobar · ADR-66 en **propuesta** · Rama `trabajo/f1-proteccion`
> Pruebas: `tests/guardian-proteccion-que-no-se-baja.test.js` (15) y `tests/proteccion-que-no-se-baja.test.js` (12). En rojo antes del código: en la primera 11 fallaban y 4 pasaban; en la segunda 11 fallaban y 1 pasaba (el control de las pruebas aisladas). Cada una en un commit anterior al primer cambio que la corrige.
> Las órdenes de las pruebas se entregan al guardián como texto: ninguna se ejecuta.

## Criterio a criterio

| Criterio | Estado | Prueba o motivo |
|---|---|---|
| CA-001-01 escritura, edición y parche | Hecho | «CA-001-01»: cinco pruebas, también con una herramienta externa. Eventos construidos |
| CA-001-02 terminal | Hecho para las formas probadas | «CA-001-02»: cuatro pruebas; los bloques de `commands/`, `agents/` y `skills/` que nombran la configuración no se detienen. Hubo que cambiar dos órdenes de la metodología (`sdd.configurar`, `sdd.constitucion`) |
| CA-001-03 carpeta de estado de la persona | Hecho para las formas probadas | «CA-001-03», con carpetas personales temporales. **No probado sobre un perfil real** |
| CA-001-04 órdenes de Fragua que cambian esas secciones | Hecho | «CA-001-04» |
| CA-001-05 programa en la propia orden | Hecho para las formas probadas | «CA-001-05». Un programa en un archivo no se ve |
| CA-002-01 huella y resumen al aprobar | Hecho | «CA-002-01», con un terminal simulado. **`fragua aprobar spec` no se ha ejecutado en un terminal real por una persona** |
| CA-002-02 un cambio detiene y dice qué | Hecho | «CA-002-02», también con la orden real |
| CA-002-03 avance y comentarios no invalidan | Hecho para el formato de tareas de la metodología | «CA-002-03». Un agente que anote otra cosa dentro de la sección de una tarea obliga a aprobar otra vez |
| CA-002-04 formato anterior | Hecho | «CA-002-04», con una línea firmada construida en la prueba |
| CA-002-05 volver a aprobar renueva | Hecho | «CA-002-05»: la orden real deja de darla por hecha y pide el terminal; la renovación con código se prueba por la función (CA-002-06) |
| CA-002-06 tareas de un archivo aparte | Hecho | «CA-002-06» |
| CA-002-07 cambio durante la ejecución | Hecho | Dos pruebas: el ejecutor y el ciclo completo con el proveedor de pruebas |
| CA-003-01 la API no lanza tareas de la petición en el equipo | Hecho | «CA-003-01», con un lanzador falso |
| CA-003-02 aisladas como antes | Hecho | «CA-003-02» y `tests/api-http.test.js` |
| CA-004-01 cadena sin informes | Hecho como aviso y opción | «CA-004-01». Sin `--exigir-informes` sigue saliendo con 0 |
| CA-004-02 límites escritos | Hecho | «CA-004-02» en las dos pruebas; `docs/GARANTIAS-Y-LIMITES.md`, `docs/hooks.md`, `docs/cadena-de-evidencia.md`, `SECURITY.md` |

## Cifras

Ejecutadas el 2026-12-05 en Windows 11, archivo a archivo (`--test-concurrency=1`), sin Docker, sin modelos de pago y **sin la suite completa**. Las de esta lista son posteriores a incorporar `trabajo/f1-config` y `trabajo/f1-guardian`:

- guardián (los 28 `tests/guardian-*.test.js`, `tests/pre-tool-guard.test.js` y `tests/evals/guardian.test.js`): 937 pruebas, 930 pasan, 0 fallan, 1 omitida, 6 pendientes (límites declarados como `test.todo`);
- aprobaciones, configuración, API y evidencia (8 archivos): 312, 312 pasan;
- ciclo y simulaciones (13 archivos en dos tandas): 220, 217 pasan, 3 omitidas;
- documentos, cifras, habilidades y verificación (38 archivos en cuatro tandas): una falló (las estadísticas de `INDICE.md`), se corrigió y su archivo volvió a pasar; `tests/garantias-documentadas.test.js` en verde;
- órdenes, habilidades e instalación tras ajustar `sdd.tareas` y `sdd.implementar` (27 archivos en dos tandas): 746, 746 pasan.

Antes de la incorporación, sobre el mismo código de esta spec: `integraciones-extremo-a-extremo`, `integraciones-aislamiento`, `evidencia-cadena`, `puertas-verificar` y `consistencia-cifras` (122, 122), `sandbox-runtime` y `tope-duro-comun` (49, 49) y `puesta-al-dia-revision` (168, 167 y 1 omitida).

`npm run typecheck`, `npm run estilo`, `generar-skills --verificar`, `generar-anfitriones --verificar` y `npm run emular` (26 instalaciones emuladas, 0 comprobaciones con fallo): sin errores. La emulación no sustituye la prueba dentro de cada herramienta.

## Integración con la rama de la beta (2026-12-05)

Tras fusionar `trabajo/beta-publica`, la sección `revision:` que añade la beta entra también en la huella (una prueba en rojo antes del cambio, «CA-002-02: la sección revision:…»). `tests/revision-en-el-ciclo.test.js` pasa a aprobar la especificación después de escribir la configuración. Las filas de garantías de esta spec son G93 a G96. Ejecutado sobre el árbol fusionado, por tandas y sin la suite completa: guardián (con las pruebas de la extensión de opencode y del registro en Claude Code) 1024 pruebas, 1017 pasan, 0 fallan, 1 omitida y 6 pendientes; aprobaciones, API, configuración, pasos y ciclo 510, 502 pasan, 1 omitida y 7 fallan en tests/demostracion.test.js, que falla con los mismos siete casos en la rama de la beta sin esta spec (0302e9e); documentos y garantías 373, 373; órdenes, habilidades e instalación 698, 698; verificación, evidencia y publicación 187, 185 y 2 omitidas. Comprobación de tipos, tipado estricto (nada empeora), estilo, generadores y emulación de instalaciones sin errores.

## Cambios en pruebas que ya existían

- `tests/helpers-spec-aprobada.js` registra la huella, como la aprobación real, e incluye `tareas.json` si existe.
- `tests/config-proyecto.test.js`: dos controles cambiaban la configuración después de aprobar y esperaban ejecutar en el equipo; ahora vuelven a aprobar antes.

## Qué queda abierto

- Un programa guardado en un archivo y ejecutado después puede registrar una aprobación sin terminal, o cambiar la configuración y el estado de la persona. **No corregido**: exige separar al agente de la cuenta de la persona o guardar la clave fuera de su alcance. **Decisión del dueño.**
- Las pruebas en el equipo pueden leer y escribir fuera de la copia. **No corregido**: exige aislamiento de sistema operativo (ADR-47).
- Una cadena de informes vacía sigue dando salida 0 sin `--exigir-informes`. La integración continua de este repositorio no usa la opción porque no guarda informes. **Decisión del dueño.**
- La huella no cubre las dependencias instaladas, la configuración propia del ejecutor de pruebas, el contenido de los programas a los que llaman las órdenes de prueba ni las variables de entorno.
- El modo clásico (`--motor clasico`) ejecuta en el proyecto sin comparar la huella.
- En un proyecto en Python, aparecer a mitad de ejecución una señal de otro ejecutor de pruebas cambia la orden detectada y detiene las pruebas siguientes: no probado.
- El guardián no ve rutas en variables, nombres armados por partes dentro de un programa, órdenes que restauran el árbol entero ni archivos desempaquetados dentro de `.sdd/`.
- Un proyecto ya instalado no recibe las reglas del guardián ni las órdenes cambiadas hasta `fragua update`.
- No verificado dentro de ninguna herramienta en una sesión real, ni con Docker, ni con un modelo real, ni en Linux o macOS.
