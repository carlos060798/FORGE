# Especificación: restos de la auditoría y defectos hallados al corregirla

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-02
> Relacionada con: auditoría de cumplimiento del 2026-12-02; specs `2026-12-02-salidas-y-textos-instalados-honestos`, `2026-12-02-guardian-correcciones-de-auditoria` y `2026-12-02-documentacion-al-dia`

## 1. Contexto y motivación

Al corregir los hallazgos de la auditoría aparecieron defectos fuera de los encargos: el despacho de tareas cargaba código de la carpeta del proyecto actual, aunque fuese ajeno; la instalación global registraba el guardián con una ruta del proyecto, que en un proyecto sin instalación local bloquearía todo; la validación de la configuración rechazaba la configuración recién instalada; un aviso prometía seguir en modo de prueba antes de detenerse; y el archivo de instrucciones instalado afirmaba que ciertos rodeos del guardián no se detectan cuando ya se bloquean.

## 2. Requisitos y criterios de aceptación

- **CA-001-01** El despacho de tareas y la lista de adaptadores cargan solo los del paquete: una carpeta de adaptadores en el proyecto actual no se importa.
- **CA-002-01** La instalación global registra el guardián y los demás ganchos con una ruta de la carpeta personal: ejecutado desde un proyecto sin instalación local, el guardián deja pasar lo inofensivo y bloquea lo peligroso.
- **CA-002-02** Una instalación global anterior con la orden del proyecto se corrige al repetirla, sin duplicar entradas ni tocar las de la persona.
- **CA-002-03** El diagnóstico reconoce la forma global como propia.
- **CA-003-01** La validación de la configuración acepta la configuración de ejemplo recién instalada, los niveles neutrales, sus alias y los modelos con precio, y sigue señalando un modelo desconocido.
- **CA-004-01** El aviso de clave ausente no promete seguir en modo de prueba.
- **CA-005-01** El archivo de instrucciones instalado no afirma que se salten rodeos que hoy se bloquean; remite a las garantías y límites.

## 3. Fuera de alcance

Registrar ganchos globales de otras herramientas; adaptadores propios de un proyecto (si se quieren, necesitan una forma de confiar en ellos que hoy no existe).
