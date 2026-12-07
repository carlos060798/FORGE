# ADR-66: La protección no se baja sin una persona

> Estado: propuesta  # propuesta | aceptada | obsoleta | reemplazada-por-ADR-XX
> Fecha: 2026-12-05
> Spec relacionada: 2026-12-05-proteccion-que-no-se-baja
> Relacionada con: ADR-65 (aislamiento elegido en la especificación); ADR-13 (API local); constitución, principios de honestidad y de aprobación humana
> Autor: Claude, dentro del plan de la beta pública que aprobó el dueño (falta su aceptación formal de esta decisión)

## Contexto

Con ADR-65 las pruebas pueden correr en el equipo de la persona. Lo que decide qué se ejecuta y con qué exigencias no estaba protegido por completo: la configuración del proyecto y el estado de la persona se podían cambiar desde el agente, la aprobación solo cubría el texto de la especificación y la API local aceptaba tareas escritas en la petición.

## Decisión

Dos defensas que no dependen una de otra.

**1. El guardián.** Un agente no cambia las secciones `sandbox:` y `modo:` de la configuración del proyecto (ni con las herramientas de escritura ni desde la terminal), no escribe, mueve ni borra la carpeta de estado de la persona (tampoco con la autorización para editar el guardián), no lanza las órdenes de Fragua que cambian esas secciones y no registra aprobaciones desde un programa escrito en la propia orden.

**2. La aprobación cubre lo que se ejecuta.** Al aprobar la especificación se registra, dentro de la misma línea firmada, una huella de:

- las secciones de la configuración que el motor lee, sin comentarios ni líneas vacías;
- la orden de pruebas que se detecta y los guiones del manifiesto del proyecto;
- la definición de las tareas del proyecto, sin su avance;
- las tareas de un archivo aparte, si se aprueba con `fragua aprobar spec --tasks <archivo>`.

La persona ve un resumen antes de teclear el código. Con `pruebas_en: equipo`, antes de ejecutar se compara lo aprobado con lo que hay y, si difiere, no se ejecuta nada y se dice qué cambió. Durante la ejecución, la configuración y las órdenes de prueba se vuelven a comparar antes de cada tanda de pruebas.

El formato del registro pasa a la versión 2. Las líneas de la versión 1 se siguen leyendo y sirven para el resto del flujo, pero no para ejecutar en el equipo: se rechazan diciendo cómo volver a aprobar.

**3. La API local** rechaza las tareas que llegan en la petición cuando las pruebas correrían en el equipo o no se puede saber dónde correrían.

**4. La comprobación de la evidencia** dice cuándo no comprobó ningún informe y admite `--exigir-informes`.

## Alternativas consideradas

- **Solo el guardián.** Lee el texto de lo que el agente pide; no ve lo que hace un programa guardado en un archivo ni existe en todas las herramientas. Por eso no basta.
- **Solo la huella.** No protege el estado de la persona ni las exigencias del proyecto fuera del nivel local.
- **Huella de todo el árbol del proyecto** (código, dependencias, configuración del ejecutor). Cambia con cada línea que escribe el modelo: obligaría a aprobar en cada iteración y la aprobación dejaría de leerse.
- **Huella del archivo de configuración entero.** Un comentario o una sección ajena al motor invalidaría la aprobación sin que cambiara nada de lo que se ejecuta.
- **Aceptar los registros anteriores en el nivel local con un aviso.** Sería bajar una protección en silencio para quien no lee avisos.
- **Guardar la clave de firma fuera del alcance del agente** (llavero del sistema o firma con confirmación). Es la única vía que cierra el límite de la aprobación desde un programa; exige piezas por sistema operativo y una decisión del dueño. No se hace aquí.
- **Que la cadena de evidencia vacía falle por defecto.** Rompería a quien ejecuta la comprobación en un proyecto que todavía no registra informes. Queda como decisión del dueño.

## Consecuencias

- Quien prueba en su equipo aprueba otra vez cuando ya existen las tareas y cada vez que cambia algo que la huella cubre.
- Las aprobaciones ya registradas no sirven para ejecutar en el equipo hasta volver a aprobar.
- Una versión anterior de Fragua no lee las líneas de la versión 2 del registro y lo dará por no íntegro.
- Los cambios legítimos de `sandbox:` o `modo:` los hace la persona a mano.

## Límites

- Un programa guardado en un archivo y ejecutado después corre con la cuenta de la persona: puede registrar una aprobación sin que nadie la lea, o cambiar la configuración y el estado. Ni el guardián ni la huella lo impiden.
- La huella no cubre las dependencias instaladas, la configuración propia del ejecutor de pruebas, el contenido de los programas a los que llaman las órdenes de prueba ni las variables de entorno con las que se lanza Fragua.
- Las pruebas que corren en el equipo pueden leer y escribir fuera de la copia.
- El modo clásico (`--motor clasico`), que se pide en la propia orden, ejecuta en el proyecto sin comparar la huella.
- El guardián no ve lo que va en una variable, codificado o armado por partes dentro de un programa.

## Cuándo revisitar

Si la clave de firma pasa a un llavero del sistema, si se implementa un aislamiento de sistema operativo (ADR-47) o si el paso de volver a aprobar resulta tan frecuente que la gente deja de leer lo que aprueba.
