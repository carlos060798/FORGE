# Verificación: cierre de las filas de seguridad del plan maestro (S-01 a S-05 y S-07)

> Fecha: 2026-12-02 (sesión de integración) · Spec en **borrador**, sin aprobar · Rama `trabajo/arquitecto`
> Prueba: `tests/guardian-cierre-de-seguridad.test.js` (21 en verde, 2 `test.todo` que son límites declarados). En rojo antes del código: 12 de los 18 primeros y 2 de los 3 del requisito 007 (commits de pruebas anteriores a los de código).

## Criterio a criterio

| Criterio | Estado | Prueba o motivo |
|---|---|---|
| CA-001-01 búsqueda que borra sin filtro por nombre desde la raíz o desde fuera | Hecho | «S-01 · CA-001-01»: 11 órdenes |
| CA-001-02 con filtro por nombre o desde una carpeta ordinaria pasa | Hecho | «S-01 · CA-001-02»: 8 controles |
| CA-002-01 instalar un paquete: límite declarado y comportamiento fijado | Hecho (declaración, no bloqueo) | «S-02»: la orden pasa y `docs/GARANTIAS-Y-LIMITES.md` lo dice con su motivo |
| CA-003-01 textos unidos uno junto a otro | Hecho | «S-03 · CA-003-01»: 5 casos, 3 controles |
| CA-003-02 límite general escrito y pendiente declarado | Hecho (declaración) | `docs/hooks.md` y `test.todo`. **La ofuscación no queda cerrada** |
| CA-004-01 configuración personal de las herramientas | Hecho | «S-04»: herramienta de escritura, edición y terminal con ruta completa; con el permiso del dueño pasa |
| CA-004-02 carpetas del proyecto que deciden órdenes o extensiones | Hecho | «S-04 · CA-004-02». Qué hace cada herramienta con esas carpetas está leído en su documentación, **no probado dentro de ellas** |
| CA-004-03 leer y escribir en carpetas ordinarias sigue pasando | Hecho | «S-04 · CA-004-03»: 5 controles |
| CA-004-04 lo que sigue editable está escrito | Hecho | «S-04 · CA-004-04» y `docs/hooks.md` |
| CA-005-01 reemplazo entero del estado con la herramienta de escritura | Hecho | «S-05 · CA-005-01» |
| CA-005-02 crear y editar por partes sigue pasando | Hecho | «S-05 · CA-005-02» |
| CA-005-03 la aprobación del plan como marca: límite escrito | Hecho (declaración) | `docs/GARANTIAS-Y-LIMITES.md`. **No cerrado**: ver abajo |
| CA-006-01 sin carpeta de la herramienta no se crea nada fuera | Hecho | «S-07 · CA-006-01» |
| CA-006-02 con carpeta, se escribe en ella | Hecho | «S-07 · CA-006-02» |
| CA-006-03 la regla de nombres está marcada como observada | Hecho | `docs/hooks.md`, comentario de `carpetaGlobalDelProyecto` |
| CA-007-01 los bloques que actualizan el estado pasan | Hecho | «hallazgo de la medición · CA-007-01» |
| CA-007-02 control: lo protegido sigue detenido desde un intérprete | Hecho | «CA-007-02» (verde antes y después) |
| CA-007-03 ningún bloque de la metodología detenido por «configuración protegida» sin nombrarla | Hecho | «CA-007-03», sobre todos los bloques de terminal de `commands/`, `agents/` y `skills/` |

## Falsos positivos medidos

Órdenes de los bloques de terminal de `commands/`, `agents/` y `skills/` (94 archivos, 1107 órdenes, bloque entero y línea a línea), evaluadas con las reglas de antes de la integración, de después de la integración y de después de los requisitos 001 a 006: **7 bloqueadas en las tres mediciones, las mismas; ninguna que pasaba queda detenida**. La medición es de las reglas de terminal; no cubre la herramienta de escritura, que solo se mide con los controles de la prueba.

Esas 7 ya se detenían en la base (`c43bb6d`). Cinco eran un defecto (requisito 007) y dejan de detenerse. Quedan 2, que no se tocan:

- Un bloque de comprobación de una app recién creada que cambia de carpeta con una variable y después escribe con ruta relativa: lo detiene la regla del cambio de carpeta que no se puede resolver. Es un falso positivo conocido de esa regla; pegado línea a línea no se detiene.
- El bloque de la orden de exportación: su programa lee el estado y la etapa y escribe otros archivos. Lo detiene la regla que reserva los campos de aprobación, que dentro de un programa no distingue leer el estado de escribirlo. **Falso positivo abierto**: esa orden no se puede ejecutar como bloque con el guardián activo. Arreglarlo sin debilitar la regla pide que la exportación sea una orden de la CLI o que la regla sepa qué archivo se escribe; no se decide aquí.

**Actualización 2026-12-05**: los dos se cierran cambiando los bloques de las órdenes, sin tocar las reglas (spec `2026-12-05-guardian-falsos-positivos-de-comandos`).

## Qué queda abierto

- **S-02** no se bloquea, por decisión (D2). Si el dueño quiere un bloqueo, haría falta una lista de dependencias acordadas que el guardián pueda leer.
- **S-03** sigue abierto en lo esencial: solo se reconoce la unión de textos contiguos. Un filtro de texto no cierra la ofuscación.
- **S-05, aprobación del plan**: sigue siendo una marca que cualquiera que escriba en el estado puede poner; el flujo legítimo de planificación la escribe desde un programa de una línea, así que bloquearla rompería ese flujo. Cerrarlo exige un registro firmado de la aprobación del plan, como el de la spec, y cambiar las órdenes de planificación y de tareas: cambio de interfaz, fuera de esta spec.
- **S-04**: solo cubre las carpetas personales con la misma forma que las del proyecto. Otras ubicaciones de configuración personal no están cubiertas. Las instrucciones y las declaraciones de servidores siguen editables por decisión del dueño.
- **S-01**: con un filtro por nombre la expresión de la búsqueda no se analiza, ni una orden envuelta en otra.
- **S-07**: la regla de nombres de la carpeta de la herramienta es observada en un equipo con Windows; no está comprobada en Linux ni en macOS ni documentada por el fabricante. Si la regla difiere, el efecto es que no se escribe memoria global (no que se escriba en un sitio equivocado). Las carpetas huérfanas que dejaron las versiones anteriores (y las pruebas) no se limpian.
- No verificado dentro de ninguna herramienta en una sesión real.
- **S-05, herramientas que parchean**: un evento traducido de otra herramienta cuyo contenido lleva la cabecera de un parche que cambia líneas no se trata como reemplazo (así sigue pasando el parche legítimo de una línea, que ya tenía prueba). Una escritura de archivo entero, en una de esas herramientas, con esa cabecera dentro del contenido no se distingue de un parche: dejaría el estado ilegible, no aprobado. En la herramienta de escritura nativa no hay ese hueco. Distinguirlo bien pide que el contrato de eventos diga cuándo una escritura es un parche.
- Dos controles de `tests/clasificacion-eventos-anfitriones.test.js` (CA-H08) comprobaban que con Claude Code aparecía `~/.claude/projects` con la carpeta inventada: era el defecto de S-07. Ahora preparan la carpeta de la herramienta y comprueban que la memoria se propaga a ella.
