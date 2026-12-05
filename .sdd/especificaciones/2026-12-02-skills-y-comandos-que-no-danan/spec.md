---
id: 2026-12-02-skills-y-comandos-que-no-danan
titulo: "Skills y comandos que no dañan el proyecto ni prometen lo que no instalan"
tamano: mediano
estado: borrador
creada: 2026-12-02
actualizada: 2026-12-02
autor: importado
constitucion_version: 1.1.0
etiquetas: [skills, comandos, publicacion, perfil-esencial, honestidad-documental]
---

# Especificación: skills y comandos que no dañan el proyecto

> **Estado: borrador, sin aprobar.** La aprobación es del dueño del proyecto; ningún agente la marca.
> Origen: auditoría de cumplimiento del 2026-12-02, hallazgos H03, H05, H10, H11, H14, H15 (skills y comandos) y H16.

## 1. Contexto y motivación

Lo que Fragua instala en el proyecto de una persona incluye guiones que publican fuera del equipo, comandos que enrutan a otros comandos y archivos de configuración que se copian tal cual. La auditoría encontró que:

- dos guiones sobrescriben el estado o la configuración del proyecto; uno crea el repositorio remoto público por defecto, añade todo lo que encuentra y sigue adelante cuando algo falla;
- la instalación por defecto trae seis comandos y su puerta de entrada manda trabajo a comandos que no instala;
- la configuración que recibe cada proyecto presenta un proveedor de modelos como el valor por defecto, aunque el motor ya no supone ninguno;
- la exportación dice incluir diez archivos y crea tres;
- el manifiesto del paquete pide ajustes que nada lee;
- hay órdenes y rutas que no existen en lo instalado, y apartados de una herramienta que salen en todas.

## 2. Objetivo

Que ningún guion instalado pueda borrar el estado del proyecto ni publicar sin que una persona lo decida; que lo instalado por defecto no mande a nadie a un callejón sin salida; y que lo que se entrega diga solo lo que hace.

## 3. Decisiones

- **D1. Nada reemplaza un archivo de control que no es suyo.** El resultado de publicar se anota en un archivo propio del guion; el de despliegues es un registro al que solo se añaden líneas.
- **D2. Publicar tiene dos tiempos.** Una primera ejecución muestra qué se publicará y dónde, y termina con «pendiente de confirmación» sin haber escrito nada fuera. Solo una segunda, con la confirmación expresa, publica. Para crear el repositorio, la confirmación es la huella de la vista previa: si algo cambia, deja de valer. Esto **no** es la cola de aprobación registrada que pide la especificación `2026-11-27-github-connect-seguro` (HU-004): esa sigue pendiente de la enmienda que decida el dueño.
- **D3. Privado por defecto**, como pide esa misma especificación.
- **D4. El perfil esencial no cambia de tamaño** (cambiarlo es decisión del dueño, ADR-24). Cada comando esencial dice qué hacer cuando la orden que citaría no está instalada.
- **D5. La configuración de ejemplo habla de niveles** (alto, medio, económico) y no propone proveedor. Las claves que el motor lee no cambian.
- **D6. Los ajustes del manifiesto que nada lee se quitan**; no se inventa un consumidor.
- **D7. Los documentos sueltos de las dos skills de publicación** (resúmenes, índices y listas de una disposición anterior, con rutas de la máquina de quien los escribió y valores por defecto ya falsos) se retiran. El procedimiento y el manejo de errores se quedan.

## 4. Requisitos y criterios de aceptación

### Requisito 001: los guiones de publicación no dañan (H03)

- **CA-001-01** Ejecutar cualquiera de los guiones de publicación, con éxito o con fallo, deja byte a byte igual el estado y la configuración del proyecto.
- **CA-001-02** El resultado de cada despliegue se añade a un registro propio; dos despliegues dejan dos entradas y una reversión queda anotada.
- **CA-001-03** Sin indicar visibilidad, el repositorio se crea privado y no se pide en ningún momento que sea público. Una visibilidad que no sea `private` ni `public` termina con código 2 antes de llamar a nada.
- **CA-001-04** Sin confirmación, ningún guion crea, sube ni despliega nada: termina con código 3 tras mostrar qué haría. Una huella que ya no corresponde al contenido tampoco publica.
- **CA-001-05** El archivo de secretos y los archivos vetados que no están versionados quedan fuera y se listan; si están versionados, ya en el índice o en el historial, no se publica (código 1). No se añade nada «todo de una vez».
- **CA-001-06** Cada fallo de una herramienta externa detiene el guion con código distinto de 0 y sin anunciar éxito. Un remoto existente hacia otra dirección no se borra; un repositorio existente con otra visibilidad no recibe nada.
- **CA-001-07** Los códigos de salida son una tabla cerrada: 0 completado, 1 fallo, 2 uso incorrecto, 3 pendiente de confirmación, 4 falta una precondición del entorno.
- **CA-001-08** Ningún guion ni texto de esas skills manda escribir encima del estado o de la configuración, escribe fuera del proyecto, imprime la credencial ni declara público como valor por defecto.

### Requisito 002: la puerta de entrada funciona con lo instalado (H05)

- **CA-002-01** En una instalación por defecto, para cada comando instalado, toda orden que cite como destino o está instalada o figura en su apartado «Órdenes fuera del perfil esencial», que dice cómo instalarla y qué hacer mientras tanto.
- **CA-002-02** La puerta de entrada dice, antes de enrutar, que compruebe si la orden está instalada; y resuelve sin órdenes ausentes el sitio sencillo, la idea nueva y la petición de ayuda.

### Requisito 003: configuración sin proveedor por defecto (H10)

- **CA-003-01** La configuración de ejemplo no presenta ningún proveedor como valor por defecto ni recomendado, no fija proveedor y asigna los modelos por nivel.
- **CA-003-02** Un proyecto recién instalado, sin credenciales ni proveedor elegido, no ejecuta tareas: termina con el código de «proveedor sin configurar».
- **CA-003-03** Ningún comentario del motor anuncia un proveedor de reserva.

### Requisito 004: la exportación no miente (H11)

- **CA-004-01** La exportación toma los archivos del paquete instalado, y el número y la lista que anuncia son los de los archivos que existen en el resultado.
- **CA-004-02** Si falta un archivo que debía incluir, termina con error y no deja un resultado a medias ni borra el anterior.
- **CA-004-03** El nombre del producto no puede sacar el resultado fuera del proyecto.

### Requisito 005: ajustes del paquete (H14)

- **CA-005-01** Todo ajuste que el manifiesto pida a la persona es leído por algo del paquete; si no hay lector, no se pide.

### Requisito 006: nada roto en lo instalado (H15)

- **CA-006-01** En una instalación real de las skills, ningún enlace relativo está roto y toda ruta del paquete o de la propia skill que se cite existe.
- **CA-006-02** Ningún texto instalado lleva rutas de la máquina de otra persona, ni órdenes que solo existen en el repositorio del paquete sin decirlo.

### Requisito 007: apartados y dependencias (H16)

- **CA-007-01** Un apartado cuyo título nombra varias herramientas solo lo reciben esas herramientas (y las carpetas compartidas).
- **CA-007-02** Una skill que necesita la línea de órdenes de Fragua, otra skill u órdenes fuera del perfil esencial lo declara en su ficha de compatibilidad, sin superar el límite del estándar.

## 5. Fuera de alcance

La cola de aprobación registrada y la integración «apagada por defecto» de la especificación `2026-11-27-github-connect-seguro` (HU-004 y CA-005-02); cambiar los comandos del perfil esencial; cambiar el vocabulario de los presets; los documentos copiados a la carpeta de documentación del proyecto; fundir las dos skills de despliegue; probar contra servicios reales.
