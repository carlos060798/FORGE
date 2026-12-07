# Especificación: integraciones de la beta 3 (GitLab, Jira e historias como incidencias)

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-05
> Origen: plan de la beta pública, fase F5.
> Continúa `2026-10-11-integraciones-externas` y `2026-12-04-veredicto-en-solicitudes-de-cambio`.

## 1. Contexto y motivación

Quien trabaja en GitLab no puede pedir en sus solicitudes de fusión el veredicto que sí tiene quien trabaja en GitHub. Quien usa en Jira los tokens limitados por permisos, que la plataforma recomienda, no puede usar la integración y tiene que crear uno sin límites. Y las historias de una especificación hay que copiarlas a mano a las incidencias del equipo. Además, la pieza que habla con GitLab estaba escrita como un solo bloque, difícil de revisar antes de cambiarla.

## 2. Objetivo

Que GitLab tenga el mismo veredicto, que Jira admita tokens limitados por permisos sin romper los que ya funcionan, y que las historias de una especificación puedan convertirse en incidencias sin duplicarse y sin que se escriba nada que una persona no haya visto y aprobado.

## 3. Requisitos y criterios de aceptación

### R001: la pieza de GitLab se puede revisar por partes

- **CA-001-01** Su comportamiento no cambia: mismos resultados, mismos errores en el mismo orden y mismas peticiones.
- **CA-001-02** Ninguna de sus funciones supera 60 líneas.

### R002: veredicto en las solicitudes de fusión de GitLab

- **CA-002-01** Un proyecto de GitLab incluye una plantilla y recibe el veredicto solo en sus solicitudes de fusión, con Fragua fijada a un cambio completo e inmutable.
- **CA-002-02** El trabajo solo termina bien si el veredicto es «pasa»; deja el informe, un resumen legible y el veredicto como datos para pasos posteriores.
- **CA-002-03** El texto que viene del proyecto no puede dar órdenes al registro de la integración continua, y las variables del trabajo, entre ellas sus credenciales, no se pasan al proceso que verifica.
- **CA-002-04** La verificación corre con un usuario sin privilegios y deja las copias donde el servicio de aislamiento puede verlas; si el proyecto ya usa los nombres reservados para ello, no se verifica y se dice.
- **CA-002-05** La documentación dice qué demuestra, qué no, y que no se ha ejecutado en GitLab.

### R003: tokens de Jira limitados por permisos

- **CA-003-01** Quien no declara ese tipo de token no nota ningún cambio.
- **CA-003-02** Declarado, las credenciales viajan solo a la entrada oficial de Atlassian para esos tokens, y el identificador del sitio se pregunta, sin credenciales, al sitio que la persona autorizó.
- **CA-003-03** Si ese identificador no llega o no tiene la forma esperada, no se envía ninguna credencial.
- **CA-003-04** Si al token le falta permiso para saber de quién es, no se publica y se dice qué permiso falta.
- **CA-003-05** El diagnóstico y la comprobación de alcance dicen qué permisos necesita cada modo.
- **CA-003-06** Un tipo de token que no se entiende detiene la orden.

### R004: las historias de la especificación como incidencias de GitHub

- **CA-004-01** Por defecto es una simulación: dice qué se crearía y qué ya existe, no escribe nada y no deja nada pendiente.
- **CA-004-02** Para escribir, la persona prepara la publicación, ve el texto exacto y la aprueba con su huella; sin esa aprobación no se escribe.
- **CA-004-03** Repetirlo no duplica: lo ya creado se reconoce, también si lo creó otra persona del equipo, y tras un fallo a medias el reintento crea solo lo que falta. La marca copiada por alguien ajeno no impide crear.
- **CA-004-04** Nunca modifica, cierra ni borra una incidencia; si una difiere de la especificación, lo dice.
- **CA-004-05** Si no se pueden revisar todas las incidencias, no se crea ninguna.
- **CA-004-06** El texto que sale va sin secretos y sin menciones ni referencias activas, y tiene topes; no se recorta en silencio.
- **CA-004-07** Escribir exige el modo más alto de la integración, el permiso que da la persona en su entorno y el destino en la lista. Ningún agente recibe una herramienta para hacerlo.

## 4. Fuera de alcance

Actualizar o cerrar incidencias; sincronizar en sentido contrario; crear incidencias en GitLab o Jira; tableros y proyectos; publicar la plantilla en el catálogo de GitLab (el repositorio de Fragua no está en GitLab); probar contra cuentas reales.

## 5. Riesgos

Todo se prueba con dobles locales: la forma real de las respuestas de las plataformas y la ejecución en GitLab quedan sin comprobar. El veredicto no resiste a una solicitud que debilite sus pruebas o cambie la configuración de la integración continua. En GitLab, el trabajo necesita un servicio de aislamiento con privilegios en la máquina que ejecuta. La aprobación por huella no puede distinguir quién teclea la orden.
