# Especificación: lo que se publica no depende de lo que no se publica

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-06
> Origen: tareas 1 y 2 del plan de cierre. El dueño aceptó el 2026-12-03, en conversación, no publicar los informes internos (decisión D13).
> Relacionada con: specs `2026-12-04-documentacion-oficial-integrada` y `2026-12-02-documentacion-al-dia`

## 1. Contexto y motivación

La copia pública del proyecto deja fuera unos informes internos, pero la documentación publicada los enlazaba y varias comprobaciones los leían: la copia no pasaba sus propias comprobaciones. Además, la documentación que viaja dentro del paquete instalable tenía enlaces a archivos que no van dentro.

## 2. Objetivo

Quien reciba la copia pública o el paquete no encuentra enlaces rotos ni comprobaciones en rojo por algo que no se le entregó, y el proyecto completo sigue exigiendo lo mismo que antes.

## 3. Requisitos y criterios de aceptación

### Requisito 001: la copia pública

- **CA-001-01** Hay una sola lista de lo que no se publica y nombra los informes internos. En el proyecto completo todo lo listado existe; en una copia pública, nada de ello.
- **CA-001-02** Ningún documento publicable enlaza algo de la lista, y una comprobación falla si alguien lo hace.
- **CA-001-03** Hay una orden que prepara la copia pública como una entrega nueva a continuación de la anterior, sin lo de la lista y marcada como copia, sin tocar el trabajo en curso y sin enviar nada a ningún sitio.
- **CA-001-04** Si el contenido de origen tiene un documento publicable que enlaza algo de la lista, la orden se niega y dice cuál.
- **CA-001-05** Las comprobaciones que leen lo que no se publica lo siguen exigiendo en el proyecto completo. Solo en una copia marcada como pública, y solo para lo listado, se omiten diciendo por qué.
- **CA-001-06** El índice de la documentación nombra los análisis internos como tales, sin enlazarlos. Para esos documentos sustituye la exigencia de enlace del criterio CA-001-01 de la spec `2026-12-04-documentacion-oficial-integrada`.

### Requisito 002: el paquete instalable

- **CA-002-01** Todo enlace relativo de los documentos que viajan en el paquete lleva a algo que también viaja.
- **CA-002-02** El paquete no lleva informes internos, ni los artefactos de especificación del proyecto, ni sus comprobaciones.
- **CA-002-03** Las direcciones del repositorio público escritas en la documentación apuntan a archivos que existen y que se publican.

## 4. Fuera de alcance

Enviar la copia o publicar el paquete. Revisar el contenido de los informes. Los enlaces a sitios de terceros y las anclas dentro de un documento.

## 5. Compatibilidad

El paquete deja de llevar los análisis internos y el archivo de instrucciones de quien desarrolla el propio proyecto, y pasa a llevar los documentos de la comunidad (seguridad, contribución, gobierno, ayuda y conducta).
