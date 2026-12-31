// @ts-check
/**
 * lenguaje-claro.js — La única tabla de «qué pasó, por qué y qué hacer» (spec 2026-12-29-hablar-claro-y-casillas, RF-002).
 *
 * Cada motivo con el que Fragua se para o falla tiene aquí su texto para quien no programa y, si la ruta técnica dice algo más, esa
 * frase (`tecnico`). El código interno no sale en la ruta guiada: se conserva con `--detalle`, en el registro y en `--json`.
 *
 * Reglas: ningún texto nombra códigos internos ni propone forzar un paso, y `hacer` dice siempre algo que se puede hacer.
 * tests/lenguaje-claro.test.js falla si aparece en el código un motivo sin su entrada.
 *
 * Módulo puro: no importa nada, para que lo use también `fragua verificar`, que no puede alcanzar los proveedores de modelo.
 */

/**
 * @typedef {Object} Explicacion
 * @property {string} que      qué pasó
 * @property {string} porque   por qué
 * @property {string} hacer    qué hacer; empieza en minúscula, para ir tras «Qué hacer:»
 * @property {string} [tecnico]    la frase de la ruta técnica
 * @property {boolean} [conDato]   el mensaje original dice algo que hace falta saber: se cita además
 */

/** @type {Readonly<Record<string, Explicacion>>} */
export const EXPLICACIONES = Object.freeze({
  // ── Tareas en pausa: motivos del ciclo (core/ciclo/estado.js, MOTIVOS) ──
  iteraciones: {
    que: 'La tarea no se ha conseguido terminar.', porque: 'Se intentó todas las veces permitidas y las pruebas siguen sin pasar.',
    hacer: 'para dejar que lo intente más veces: fragua resume --decision continuar --iteraciones-extra 3. Si ya van varias, descártala y pide a tu asistente que la parta en trozos más pequeños.',
    tecnico: 'se alcanzó el máximo de ejecuciones sin que las pruebas pasen',
  },
  presupuesto: {
    que: 'Se paró para no gastar más.', porque: 'Se alcanzó el tope de gasto que tenías puesto, o la siguiente petición podía pasarlo.',
    hacer: 'si quieres seguir, autoriza más dólares (este ejemplo son 2): fragua resume --decision continuar --presupuesto-extra 2. Si usas tu suscripción, sube tú su tope de llamadas: fragua config set suscripcion.llamadas_dia <número>',
    tecnico: 'se alcanzó el tope de gasto de la sesión', conDato: true,
  },
  infraestructura: {
    que: 'No se pudo seguir por un problema ajeno al código.', porque: 'Falló el programa que ejecuta las pruebas o el servicio de inteligencia artificial.',
    hacer: 'comprueba tu conexión y, si usas Docker, que esté abierto; fragua doctor te dice qué falta. Después: fragua resume --decision continuar',
    tecnico: 'el entorno de ejecución o el proveedor de modelos falló', conDato: true,
  },
  dependencias: {
    que: 'El asistente quiere hacer un cambio que decides tú, y no se ha aplicado.', porque: 'Afecta a los programas de otros que usa tu proyecto, a algo que se ejecuta solo o a dónde se envían datos.',
    hacer: 'pregúntale a tu asistente para qué lo necesita. Si te convence, haz ese cambio y sigue con fragua resume --decision continuar; si no, descarta la tarea.',
    tecnico: 'el implementador propone cambiar las dependencias del proyecto',
  },
  salida_invalida: {
    que: 'El asistente respondió algo que no se puede usar.', porque: 'Su respuesta no traía los archivos que se le pidieron, o no se entendía. No se ha escrito nada con ella.',
    hacer: 'vuelve a intentarlo: fragua resume --decision continuar. Si se repite, pide que la tarea se escriba con más detalle.',
    tecnico: 'un agente no devolvió una salida utilizable',
  },
  exito_sospechoso: {
    que: 'Las pruebas pasan, pero no me fío del resultado.', porque: 'Hay señales de que no llegaron a comprobar nada.',
    hacer: 'pide a tu asistente que revise las pruebas de esta tarea y sigue con fragua resume --decision continuar. No la aceptes sin haber probado tú lo que hace.',
    tecnico: 'las pruebas pasan, pero hay señales de que no demuestran nada (mira el detalle)',
  },
  sin_progreso: {
    que: 'La tarea está atascada.', porque: 'Las pruebas fallan igual varias veces seguidas: puede que la que está mal sea la prueba.',
    hacer: 'pide a tu asistente que mire si la prueba es correcta. Después, fragua resume --decision continuar, o descártala.',
    tecnico: 'las pruebas fallan igual varias veces seguidas: puede que estén rotas (mira el detalle)',
  },
  pruebas_no_fallan: {
    que: 'Las pruebas nuevas no sirven todavía.', porque: 'Pasan antes de construir nada, así que no pueden decir si lo construido funciona.',
    hacer: 'deja que las escriba de nuevo: fragua resume --decision continuar',
    tecnico: 'las pruebas recién escritas pasan sin que exista la implementación: no demuestran nada (mira el detalle)',
  },
  pruebas_debiles: {
    que: 'Las pruebas pasan, pero vigilan poco.', porque: 'Se pusieron errores a propósito en el código y casi ninguno se notó.',
    hacer: 'deja que mejore las pruebas: fragua resume --decision continuar',
    tecnico: 'las pruebas pasan, pero detectan pocos cambios deliberados en el código (mira el detalle)',
  },
  perfil: {
    que: 'Los permisos del asistente han cambiado a mitad de la tarea.', porque: 'La configuración ya no le deja hacer lo mismo que cuando empezó, o no se entiende.',
    hacer: 'si el cambio es tuyo, descarta la tarea y empiézala de nuevo con fragua run. Si no lo es, pregunta a tu asistente qué cambió en .sdd/sdd.config.yaml.',
    tecnico: 'el perfil de un rol no se pudo resolver o es ahora más estrecho que con el que empezó la tarea (mira el detalle)', conDato: true,
  },
  puerta: {
    que: 'Las pruebas pasan, pero falta un control de calidad.', porque: 'Uno de los controles que declara tu proyecto no pasó.',
    hacer: 'deja que lo corrija: fragua resume --decision continuar',
    tecnico: 'las pruebas pasan, pero una puerta de calidad declarada no pasa (mira el detalle)', conDato: true,
  },
  regresion: {
    que: 'Algo que ya funcionaba ha dejado de funcionar.', porque: 'No pasan las pruebas de lo que pediste no cambiar, o esa lista no se entiende.',
    hacer: 'deja que lo repare: fragua resume --decision continuar. Si no lo consigue, descarta la tarea: tus archivos vuelven a como estaban.',
    tecnico: 'las pruebas declaradas en no_cambiar no pasan, o la declaración no es válida (mira el detalle)', conDato: true,
  },
  revision_incompleta: {
    que: 'Las pruebas pasan, pero falta la revisión del código.', porque: 'Tu proyecto exige una revisión automática y no se completó.',
    hacer: 'vuelve a intentarla: fragua resume --decision continuar',
    tecnico: 'las pruebas pasan, pero la revisión automática exigida no se completó (mira el detalle)',
  },

  // Las pruebas ya pasan porque quedó el código de un intento que se cortó (core/ciclo/interrumpida.js)
  intento_anterior: {
    que: 'Las pruebas nuevas no dicen nada todavía.', porque: 'Pasan antes de construir porque un intento anterior de esta tarea se cortó y su código sigue en el proyecto.',
    hacer: 'devuelve los archivos a como estaban con fragua resume --decision abortar y empieza de nuevo con fragua run.',
    tecnico: 'un intento anterior de esta tarea se cortó y su código sigue en el proyecto: por eso las pruebas ya pasan. Para volver a empezarla limpia: fragua resume --decision abortar y después fragua run',
  },

  // ── Tareas en pausa: el código que encabeza el detalle; dice más que el motivo ──
  'FALTA-CONTEXTO': {
    que: 'El asistente necesita un dato que no tiene.', porque: 'Con lo que está escrito en el plan no puede hacer la tarea.',
    hacer: 'da tú ese dato en tu terminal y sigue sin repetir lo hecho: fragua resume --nota "<dato>". Si el dato cambia algo de lo que firmaste, descarta este intento (fragua resume --decision abortar), pide a tu asistente que lo escriba en la especificación o en el plan, firma otra vez (fragua aprobar spec) y construye de nuevo (fragua run).',
    tecnico: 'el agente dice que le falta información (mira el detalle)',
  },
  'NOTA-CONTRADICE': {
    que: 'No se ha seguido: el dato que diste contradice lo que firmaste.', porque: 'Una nota añade información; no cambia lo acordado. La nota se ha retirado.',
    hacer: 'si vale lo que firmaste, sigue con fragua resume --decision continuar. Si vale el dato nuevo, descarta este intento (fragua resume --decision abortar), pide a tu asistente que lo escriba en la especificación, firma otra vez (fragua aprobar spec) y construye de nuevo (fragua run).',
    tecnico: 'el dato que diste contradice lo que firmaste (mira el detalle)',
  },
  'NO-PUEDO': {
    que: 'El asistente dice que no puede hacer esta tarea.', porque: 'Lo que pide no se puede hacer tal como está escrito.',
    hacer: 'cuéntaselo a tu asistente y pídele que cambie la tarea. Después descarta este intento (fragua resume --decision abortar), firma otra vez (fragua aprobar spec) y construye de nuevo (fragua run).',
    tecnico: 'el agente dice que no puede hacer la tarea (mira el detalle)',
  },
  'ALCANCE-FUERA': {
    que: 'El asistente quiso cambiar archivos que no estaban en lo acordado, y no se le dejó.', porque: 'Cada tarea dice qué archivos puede tocar, y estos no están entre ellos.',
    hacer: 'para que lo resuelva sin tocarlos: fragua resume --decision continuar. Si hace falta tocarlos, pide que se añadan a la tarea y vuelve a firmar (fragua aprobar spec).',
    tecnico: 'se intentó escribir fuera de los archivos que declara la tarea (mira el detalle)',
  },
  'AGENTE-SIN-ESCRITURA': {
    que: 'La tarea está encargada a quien no puede hacerla.', porque: 'Se asignó a un agente que solo opina o diseña y no escribe archivos.',
    hacer: 'pide a tu asistente que la reasigne a uno que escriba código, vuelve a firmar (fragua aprobar spec) y sigue con fragua resume --decision continuar',
    tecnico: 'la tarea está asignada a un agente que no escribe archivos (mira el detalle)',
  },
  'ARCHIVO-NO-CABE': {
    que: 'Un archivo es demasiado grande para trabajar con él de una vez.', porque: 'No cabe entero en lo que se le puede enseñar al asistente, y tendría que cambiarlo sin verlo.',
    hacer: 'pide a tu asistente que divida ese archivo o esa tarea y sigue con fragua resume --decision continuar',
    tecnico: 'un archivo que hay que cambiar no cabe en el tope de contexto (mira el detalle)',
  },
  'CONTEXTO-NO-CABE': {
    que: 'La tarea trae demasiado para leer de una vez.', porque: 'Lo que hay que enseñar al asistente supera el límite.',
    hacer: 'pide a tu asistente que la parta en tareas más pequeñas, vuelve a firmar (fragua aprobar spec) y sigue.',
    tecnico: 'lo que la tarea tiene que leer no cabe en el tope de contexto (mira el detalle)',
  },
  'PLAN-SECCION-NO-ENCONTRADA': {
    que: 'La tarea señala una parte del plan que no existe.', porque: 'El plan cambió o el título se escribió mal.',
    hacer: 'pide a tu asistente que corrija esa referencia, vuelve a firmar (fragua aprobar spec) y sigue con fragua resume --decision continuar',
    tecnico: 'la tarea cita una sección del plan que no está (mira el detalle)', conDato: true,
  },
  'PLAN-SECCION-REPETIDA': {
    que: 'La tarea señala una parte del plan que está dos veces.', porque: 'Hay dos partes con el mismo título y no se sabe cuál es.',
    hacer: 'pide a tu asistente que cambie uno de los dos títulos, vuelve a firmar (fragua aprobar spec) y sigue con fragua resume --decision continuar',
    tecnico: 'la tarea cita un título que se repite en el plan (mira el detalle)', conDato: true,
  },
  'HUMO-SIN-ORDEN': {
    que: 'Falta una forma de comprobar que la aplicación arranca de verdad.', porque: 'La tarea une la pantalla con el servidor, y nada comprueba las dos cosas juntas.',
    hacer: 'pide a tu asistente que prepare esa comprobación (la llama «prueba de humo») y sigue con fragua resume --decision continuar',
    tecnico: 'la tarea une servidor y pantalla y no hay prueba de humo declarada (mira el detalle)',
  },
  'CRITERIO-FORMATO': {
    que: 'Una de las condiciones de la especificación no se puede leer.', porque: 'Su número está escrito de una forma que Fragua no reconoce.',
    hacer: 'pide a tu asistente que corrija la numeración, vuelve a firmar (fragua aprobar spec) y sigue.',
    tecnico: 'la tarea declara un criterio que no tiene la forma CA-001-01 (mira el detalle)',
  },

  // ── Antes de construir: el plan, el diseño y la tecnología ──
  'COBERTURA-CA-FORMATO': {
    que: 'Una de las condiciones de la especificación no se puede leer.', porque: 'Su número está escrito de una forma que Fragua no reconoce, y nadie la construiría.',
    hacer: 'pide a tu asistente que corrija la numeración de los criterios y vuelve a firmar: fragua aprobar spec',
  },
  'COBERTURA-CA-SIN-TAREA': {
    que: 'Hay algo de lo que pediste que nadie va a construir.', porque: 'Ninguna tarea se encarga de una de las condiciones de la especificación.',
    hacer: 'pide a tu asistente que añada la tarea que falta y vuelve a firmar: fragua aprobar spec', conDato: true,
  },
  'COBERTURA-CONSUMO-SIN-PROVEEDOR': {
    que: 'Las tareas no encajan entre sí.', porque: 'Una necesita algo que ninguna tarea anterior prepara.',
    hacer: 'pide a tu asistente que ordene las tareas o añada la que falta y vuelve a firmar: fragua aprobar spec', conDato: true,
  },
  'COBERTURA-DATO-INVALIDO': {
    que: 'Una tarea está mal escrita.', porque: 'Tiene un dato que Fragua no entiende.',
    hacer: 'pide a tu asistente que la corrija y vuelve a firmar: fragua aprobar spec', conDato: true,
  },
  'DIS-CRITERIO-SIN-BOCETO': {
    que: 'Falta el dibujo de una pantalla.', porque: 'La especificación habla de una pantalla y no hay ningún boceto suyo.',
    hacer: 'pide a tu asistente que dibuje esa pantalla y vuelve a firmar: fragua aprobar spec', conDato: true,
  },
  'TEC-DECISION-ILEGIBLE': {
    que: 'No se entiende con qué tecnología se va a construir.', porque: 'El archivo donde se anotó la decisión está mal escrito.',
    hacer: 'pide a tu asistente que corrija la decisión de tecnología y vuelve a firmar: fragua aprobar spec', conDato: true,
  },
  'TEC-DECISION-CHOCA': {
    que: 'La tecnología acordada no es la que tiene la carpeta.', porque: 'Se decidió una y el proyecto ya está hecho con otra.',
    hacer: 'pide a tu asistente que corrija la decisión o prepare el proyecto con la acordada, y vuelve a firmar: fragua aprobar spec', conDato: true,
  },

  // ── `fragua run` y `fragua resume` no llegan a empezar ──
  sin_firma: {
    que: 'Todavía no se puede construir.', porque: 'Falta tu firma, o lo que firmaste ya no es lo que hay.',
    hacer: 'léelo y fírmalo tú, en tu terminal: fragua aprobar spec', conDato: true,
  },
  firma_cambiada: {
    que: 'No se construye nada: algo cambió después de tu firma.', porque: 'Solo se construye lo que tú firmaste.',
    hacer: 'mira qué cambió y, si lo quieres así, firma otra vez en tu terminal: fragua aprobar spec', conDato: true,
  },
  otra_etapa: {
    que: 'Todavía no toca construir.', porque: 'Falta un paso anterior.',
    hacer: 'mira qué paso toca: fragua status',
  },
  otra_especificacion: {
    que: 'Lo que está a medias es de otro trabajo.', porque: 'Has empezado una especificación nueva y el proyecto sigue en los pasos de la anterior.',
    hacer: 'firma la nueva con fragua aprobar spec y empieza su ciclo con fragua step plan',
  },
  sin_tareas: {
    que: 'No hay nada que construir todavía.', porque: 'Aún no están escritas las tareas.',
    hacer: 'pide a tu asistente que prepare el plan y las tareas; después firma con fragua aprobar spec',
  },
  no_se_puede_empezar: {
    que: 'No se puede empezar.', porque: 'Algo de lo que hace falta no está bien.',
    hacer: 'enséñale este mensaje a tu asistente y pídele que lo corrija; fragua status te dice el paso que toca.', conDato: true,
  },
  ya_en_marcha: {
    que: 'Ya hay una construcción en marcha en este proyecto.', porque: 'Dos a la vez se pisarían los archivos y el gasto.',
    hacer: 'espera a que termine la otra y repite la orden.', conDato: true,
  },
  // No detiene: un gestor de paquetes que no se admite, o un archivo de bloqueo que no se puede usar
  otras_versiones: {
    que: 'Se usarán otras versiones de los programas que necesita tu proyecto.', porque: 'No se puede usar el archivo que fija las tuyas.',
    hacer: 'puedes seguir. Para usar las tuyas, pide a tu asistente que vuelva a generar ese archivo con una versión reciente de su programa.', conDato: true,
  },
  tarea_cortada: {
    que: 'Una construcción se quedó a medias.', porque: 'Se cortó antes de terminar: por ejemplo, se apagó el equipo o se cerró la ventana. Ahora no se ha cambiado ni gastado nada.',
    hacer: 'para seguir donde estaba, sin pagar otra vez lo hecho: fragua resume. Para descartarla y dejar los archivos como antes: fragua resume --decision abortar', conDato: true,
  },
  restos_de_un_corte: {
    que: 'Quedan archivos a medias de una construcción anterior.', porque: 'Se descartó, pero un intento que se había cortado antes dejó cambios sin deshacer.',
    hacer: 'deja los archivos como estaban con fragua resume --decision abortar; después, fragua run.', conDato: true,
  },
  sin_aislamiento: {
    que: 'No se puede empezar: falta el sitio seguro donde ejecutar el código.', porque: 'Tu proyecto prueba el código dentro de Docker, separado de tu equipo, y ahora no está disponible.',
    hacer: 'abre Docker, espera a que termine de arrancar y repite; si no lo tienes, fragua doctor te explica cómo. También puedes elegir probar en tu equipo sin esa separación: pídeselo a tu asistente y vuelve a firmar.',
  },
  sin_aislamiento_exigido: {
    que: 'No se puede empezar: falta el sitio seguro donde ejecutar el código.', porque: 'Tu proyecto exige probar el código dentro de Docker, separado de tu equipo, y ahora no está disponible.',
    hacer: 'abre Docker, espera a que termine de arrancar y repite; si no lo tienes, fragua doctor te explica cómo.',
  },
  docker_no_lee_la_carpeta: {
    que: 'Docker está abierto, pero no puede leer la carpeta del proyecto.', porque: 'Sin leerla no se pueden ejecutar las pruebas. No se ha gastado nada.',
    hacer: 'da permiso a Docker para esa carpeta, o mueve el proyecto dentro de tu carpeta de usuario, y repite.', conDato: true,
  },
  aislamiento_no_disponible: {
    que: 'No se puede empezar: tu equipo no tiene el aislamiento que pide el proyecto.', porque: 'Fragua no usa otro distinto sin decírtelo.',
    hacer: 'enséñale este mensaje a tu asistente para instalarlo o elegir otro; fragua doctor comprueba el resultado.', conDato: true,
  },
  runner_no_disponible: {
    que: 'No se pudo preparar el programa que ejecuta las pruebas.', porque: 'Falta o no responde.',
    hacer: 'ejecuta fragua doctor y sigue lo que indique.', conDato: true,
  },
  sin_clave: {
    que: 'Falta la clave del servicio de inteligencia artificial.', porque: 'Sin ella no se puede pedir el código. No se ha gastado nada.',
    hacer: 'pon la clave en tu entorno y repite, o usa otro servicio: fragua doctor te guía. No la escribas en un archivo del proyecto.', conDato: true,
  },
  sin_proveedor: {
    que: 'Falta elegir qué inteligencia artificial va a construir.', porque: 'No hay ninguna configurada, o falta tu permiso para usarla. No se ha gastado nada.',
    hacer: 'elige una como dice el motivo y repite; fragua doctor comprueba que esté bien.', conDato: true,
  },
  paquete_del_proveedor: {
    que: 'Falta instalar una pieza del servicio de inteligencia artificial.', porque: 'El servicio está elegido, pero no su programa de conexión.',
    hacer: 'instálala con la orden que dice el motivo y repite.', conDato: true,
  },
  sin_herramientas: {
    que: 'El servicio elegido no sirve para la forma de trabajar configurada.', porque: 'El proyecto pide trabajar por turnos y ese servicio no sabe.',
    hacer: 'pide a tu asistente que cambie el modo de trabajo o el servicio, y repite.', conDato: true,
  },
  modo_configuracion: {
    que: 'La configuración del proyecto pide algo que no existe.', porque: 'Hay un ajuste mal escrito o retirado.',
    hacer: 'enséñale este mensaje a tu asistente y pídele que lo corrija; fragua config validate comprueba el resultado.', conDato: true,
  },
  riesgo_no_declarado: {
    que: 'El proyecto maneja algo delicado y no se ha dicho.', porque: 'Hay señales de datos de personas, pagos, cuentas de usuario o acceso público, y eso pide más cuidado.',
    hacer: 'pide a tu asistente que suba el nivel de cuidado del proyecto a «mvp» y vuelve a firmar.', conDato: true,
  },
  bajada_sin_aprobar: {
    que: 'Alguien ha bajado el nivel de cuidado del proyecto sin tu permiso.', porque: 'Bajarlo quita comprobaciones, y eso solo lo decides tú.',
    hacer: 'si no lo has pedido, di a tu asistente que lo deje como estaba. Si lo quieres así, fírmalo tú con la orden que dice el motivo.', conDato: true,
  },
  piso_modelo: {
    que: 'El modelo elegido es demasiado sencillo para este proyecto.', porque: 'El nivel de cuidado del proyecto pide uno mejor.',
    hacer: 'pide a tu asistente que elija un modelo del nivel que dice el motivo, y repite.', conDato: true,
  },
  fallo: {
    que: 'La orden no ha podido terminar.', porque: 'Hubo un error.',
    hacer: 'enséñale este mensaje a tu asistente; fragua status te dice cómo está el proyecto.', conDato: true,
  },
  revision: {
    que: 'Hay tareas que esperan tu decisión.', porque: 'Fragua no sigue sin ti cuando algo no está claro.',
    hacer: 'léelas y decide: fragua resume',
  },
  tarea_fallida: {
    que: 'La tarea no se ha podido hacer.', porque: 'Hubo un error al trabajar en ella.',
    hacer: 'enséñale este mensaje a tu asistente y después: fragua resume', conDato: true,
  },

  nota_exige_persona: { que: 'La nota solo la puede escribir una persona.', porque: 'Habla en tu nombre, y la orden no la ejecutó una persona en su terminal.', hacer: 'escríbela tú en tu terminal: fragua resume --nota "<dato>"', conDato: true },
  nota_no_valida: { que: 'No se ha guardado la nota.', porque: 'Una nota solo da un dato que falta: no puede llevar claves ni cambiar lo que firmaste.', hacer: 'corrige lo que dice el motivo y repite: fragua resume --nota "<dato>"', conDato: true },
  nota_sin_destino: { que: 'No se ha guardado la nota.', porque: 'Tiene que ir a una sola tarea que ya haya empezado.', hacer: 'mira qué tareas esperan con fragua resume y repite para una de ellas.', conDato: true },
  tope_exige_persona: { que: 'El tope de gasto solo lo puede ampliar una persona.', porque: 'Es tu dinero, y la orden no la ejecutó una persona en su terminal.', hacer: 'ejecútala tú en tu terminal: fragua resume --decision continuar --presupuesto-extra <dólares>', conDato: true },
  sin_confirmar: { que: 'No se ha cambiado nada.', porque: 'El código no coincide o no hubo respuesta.', hacer: 'vuelve a ejecutar la orden y escribe el código tal como sale.' },
  nada_que_decidir: { que: 'No hay ninguna tarea esperando una decisión; --decision no se aplica.', porque: 'Decidir solo sirve cuando Fragua se ha parado a preguntarte. No se ha cambiado nada.', hacer: 'mira qué toca ahora: fragua status' },
  // Una decisión que no se puede aplicar a esa tarea (`<tarea>` es su nombre)
  otra_sesion: { que: 'tu decisión no se aplica y no se ha cambiado nada.', porque: 'Esa tarea quedó parada en una sesión anterior y la de ahora es otra.', hacer: 'descártala con fragua resume --decision abortar --tarea <tarea>; si aún la quieres, después constrúyela otra vez con fragua run.' },
  no_escribe_codigo: { que: 'tu decisión no se aplica.', porque: 'La tarea está encargada a un agente que no escribe archivos.', hacer: 'pide a tu asistente que la reasigne y repite con «continuar»; para descartarla, fragua resume --decision abortar --tarea <tarea>.' },
  nada_construido: { que: 'tu decisión no se aplica.', porque: 'Todavía no hay nada construido que dar por bueno.', hacer: 'que lo intente otra vez (fragua resume --decision continuar) o descártala (fragua resume --decision abortar).' },
  // ── `fragua step` y `fragua reset` ──
  paso_no_permitido: { que: 'Todavía no se puede pasar a ese paso.', porque: 'Falta algo de lo anterior.', hacer: 'mira qué toca ahora: fragua status', conDato: true },
  reinicio: { que: 'No se ha reiniciado nada.', porque: 'Volver al principio hace repetir los pasos y la firma, y casi nunca hace falta: para empezar otra cosa basta con contársela a tu asistente.', hacer: 'mira qué toca ahora: fragua status' },

  // ── `fragua comprobar` y `fragua verificar`: motivoCodigo ──
  uso_invalido: { que: 'La orden no se entiende.', porque: 'Falta algo o sobra algo en lo que se escribió.', hacer: 'corrige lo que dice el motivo y repite; con --help salen las opciones.', conDato: true },
  configuracion_ilegible: { que: 'No se puede leer la configuración del proyecto.', porque: 'El archivo tiene algo mal escrito.', hacer: 'corrige .sdd/sdd.config.yaml y compruébalo con fragua config validate.' },
  estado_ilegible: { que: 'No se puede leer en qué punto está el proyecto.', porque: 'El archivo donde se anota está dañado.', hacer: 'no lo borres: ejecuta fragua doctor y sigue lo que indique.' },
  verificacion_en_curso: { que: 'Ya hay otra comprobación en marcha.', porque: 'Dos a la vez se estorbarían.', hacer: 'espera a que termine la otra comprobación y repite.' },
  copia_no_utilizable: { que: 'No se puede usar la copia donde construye Fragua.', porque: 'Tu carpeta no se ha tocado.', hacer: 'mira cómo está la copia con fragua copia; para construir en tu carpeta: fragua run --sin-copia', conDato: true },
  sin_aislar_exige_persona: { que: 'Probar sin separación del equipo solo lo puede autorizar una persona.', porque: 'El código se ejecutaría con tus permisos, y la orden la ejecutó un agente o no había un terminal.', hacer: 'que la persona abra su terminal y ejecute ella la misma orden.', conDato: true },
  aislamiento_exigido: { que: 'Este proyecto no permite probar fuera de Docker.', porque: 'Su configuración exige que el código se pruebe separado del equipo.', hacer: 'arranca Docker y repite sin --sin-aislar.' },
  aceptar_exige_persona: { que: 'Aceptar algo sin comprobar solo lo puede hacer una persona.', porque: 'La orden la ejecutó un agente o no había un terminal.', hacer: 'que la persona abra su terminal y ejecute ella la misma orden.', conDato: true },
  rojo_no_demostrado: { que: 'Las pruebas no demuestran el cambio.', porque: 'También pasan con el código de antes.', hacer: 'añade una prueba que falle con el código de antes y repite. Si tu cambio ya está en un commit, compara con el de antes con --desde.' },
  errores_no_detectados: { que: 'Las pruebas no notan los errores.', porque: 'Se pusieron errores a propósito y siguieron pasando.', hacer: 'haz que la prueba compruebe el resultado (qué devuelve o qué cambia), no solo que el código se ejecuta.' },
  ejemplo_incumplido: { que: 'El código no cumple un ejemplo acordado.', porque: 'Con esos datos no sale el resultado que se escribió antes.', hacer: 'corrige el código para que cumpla lo acordado y repite. Si el que está mal es el ejemplo, que la persona lo cambie y lo vuelva a firmar: fragua ejemplos firmar.' },
  ejemplos_cambiados: { que: 'Los ejemplos acordados cambiaron después de firmarlos.', porque: 'Ya no son los que la persona dio por buenos.', hacer: 'recupera los ejemplos como estaban. Si el cambio es correcto, que la persona los mire y los firme en su terminal: fragua ejemplos firmar.' },
  ejemplo_sin_resultado: { que: 'No se pudo comprobar un ejemplo acordado.', porque: 'El código no devolvió nada que se pueda comparar.', hacer: 'mira que el archivo y la función existan, que se carguen sin arrancar nada y que devuelvan un dato sencillo (número, texto, lista…).' },
  sin_comprobaciones: { que: 'Las pruebas no comprueban nada.', porque: 'Ejecutan el código, pero no miran el resultado.', hacer: 'añade a la prueba una comprobación (assert, expect…) del resultado que esperas.' },
  no_medido: { que: 'No se pudo saber si las pruebas notarían un error.', porque: 'La medición no dio un resultado claro.', hacer: 'mira que la prueba ejecute lo que cambiaste y que compruebe el resultado con assert o expect: otros errores no se reconocen como comprobación.' },
  no_aplicable: { que: 'No hay código cambiado que comprobar.', porque: 'Solo cambiaron pruebas, configuración o documentos.', hacer: 'si tu cambio ya está en un commit, compara con el de antes: fragua comprobar --desde <rama o commit>.' },
  cambio_sin_reponer: { que: 'No se pudo separar tu cambio de otro.', porque: 'También cambió algo que Fragua no sabe volver a poner como estaba.', hacer: 'confirma ese cambio de configuración por separado y repite con --desde <ese commit>.' },
  original_no_disponible: { que: 'No se pudo comparar con lo de antes.', porque: 'No está completa la versión anterior del proyecto.', hacer: 'descarga el historial completo del repositorio, o elige otra referencia con --desde.' },
  resultado_inestable: { que: 'Las pruebas unas veces pasan y otras no.', porque: 'El resultado depende de la suerte, no de tu código.', hacer: 'arregla primero la prueba que cambia de resultado (suele ser por la hora, el orden o el azar).' },
  rojo_no_concluyente: { que: 'No se pudo saber si las pruebas demuestran el cambio.', porque: 'Con el código de antes no llegaron a dar un resultado claro.', hacer: 'repite; si vuelve a pasar, mira --detalle.' },
  salida_no_reconocida: { que: 'No se entiende lo que dicen las pruebas.', porque: 'Se ejecutan con un programa que Fragua no sabe leer.', hacer: 'usa node --test, jest, vitest, pytest, unittest o go test para poder leer prueba a prueba.' },
  pruebas_cortadas: { que: 'Las pruebas no llegaron al final.', porque: 'Algo cerró el programa antes de tiempo.', hacer: 'quita lo que cierra el proceso (process.exit) del código que cargan las pruebas; si dependen de una condición, márcalas con skip en vez de no declararlas.' },
  todas_saltadas: { que: 'No se comprobó nada.', porque: 'Todas las pruebas están marcadas para saltarse.', hacer: 'quita la marca que las salta (skip, todo) y repite.' },
  archivos_sin_pruebas: { que: 'No se comprobó nada.', porque: 'Los archivos de pruebas están vacíos.', hacer: 'escribe al menos una prueba en esos archivos.' },
  bloqueo_no_respetado: { que: 'Se probó con otras versiones de los programas que usa tu proyecto.', porque: 'No se pudo usar el archivo que fija esas versiones: con las tuyas el resultado puede ser otro.', hacer: 'mira con --detalle por qué no se pudo usar tu archivo de bloqueo; con una versión reciente de tu gestor suele bastar volver a generarlo.', conDato: true },
  referencia_invalida: { que: 'No se encuentra la versión con la que comparar.', porque: 'La referencia no existe en este proyecto.', hacer: 'mira si git log --oneline funciona aquí y si sale esa referencia, y repite.' },
  historial_incompleto: { que: 'No se puede comparar con lo de antes.', porque: 'El historial del proyecto está recortado.', hacer: 'descarga el historial completo del repositorio y repite.' },
  sin_base: { que: 'No se sabe con qué comparar.', porque: 'No se encontró la versión de partida.', hacer: 'di contra qué comparar: fragua comprobar --desde <rama o commit de antes del cambio>.' },
  avisos_graves: { que: 'Las pruebas pasan, pero hay un aviso grave.', porque: 'El cambio debilita lo que las pruebas vigilan.', hacer: 'corrige lo que dice el aviso y repite.' },
  avisos_aceptados: { que: 'Comprobado, con avisos graves que aceptó una persona.', porque: 'Alguien los leyó y los dio por buenos en su terminal.', hacer: 'nada: queda anotado quién los aceptó y por qué.' },
  causa_sin_separar: { que: 'Las pruebas demuestran el cambio, con una duda.', porque: 'También cambiaron otras cosas que podrían influir.', hacer: 'si quieres estar seguro, comprueba cada cambio por separado.' },
  solo_constantes: { que: 'Las pruebas demuestran el cambio, pero vigilan solo una parte.', porque: 'Solo notaron errores en valores fijos.', hacer: 'añade una prueba que mire también lo que hace el código.' },
  sin_errores_que_medir: { que: 'Las pruebas demuestran el cambio, pero no se midió cuánto vigilan.', porque: 'En lo que cambiaste no había dónde poner un error de prueba.', hacer: 'nada obligatorio: mira tú que haga lo que esperas.' },
  // Avisos graves (core/verificar/graves.js)
  pruebas_borradas: { que: 'El cambio borró una prueba.', porque: 'Lo que vigilaba ya no lo vigila nadie.', hacer: 'recupera esa prueba' },
  pruebas_saltadas: { que: 'El cambio dejó una prueba sin ejecutar.', porque: 'Está marcada para saltarse.', hacer: 'quita la marca que la salta (skip, todo, only) y arregla lo que falle' },
  lineas_sin_ejecutar: { que: 'Hay código nuevo que ninguna prueba ejecuta.', porque: 'Un error ahí no se notaría.', hacer: 'añade una prueba que ejecute esas líneas y compruebe el resultado' },
  pocos_errores_detectados: { que: 'Las pruebas notan pocos errores.', porque: 'Se pusieron varios a propósito y se escapó más de la mitad.', hacer: 'haz que las pruebas comprueben más casos y el valor exacto' },

  // ── Hasta dónde llega una comprobación (core/modos/garantia.js) ──
  G0: { que: 'Nadie ha ejecutado las pruebas por su cuenta.', porque: 'El resultado es lo que dice el asistente.', hacer: 'compruébalo tú: fragua verificar --registrar' },
  G1: { que: 'Las pruebas se ejecutaron de verdad, con alguna garantía de menos.', porque: 'No se ejecutaron separadas de tu equipo, o no consta que fallaran antes del cambio.', hacer: 'nada obligatorio; con Docker abierto y fragua run la garantía es mayor.' },
  G2: { que: 'Las pruebas se ejecutaron separadas de tu equipo, y constaba que antes fallaban.', porque: 'Es el nivel más alto que da Fragua hoy.', hacer: 'nada: solo queda que mires tú que hace lo que pediste.' },
  G3: { que: 'El resultado lo puede comprobar cualquiera por su cuenta.', porque: 'Fragua todavía no da este nivel.', hacer: 'nada.' },

  desconocido: {
    que: 'Fragua se ha parado y necesita que alguien lo mire.', porque: 'Es un motivo que esta versión no sabe explicar mejor.',
    hacer: 'repite la orden con --detalle y enséñale el resultado a tu asistente.', conDato: true,
  },
});

/** Qué entrada explica cada código de salida de `run` y `resume` (el 0 no se explica). @type {Readonly<Record<number, string>>} */
export const POR_SALIDA = Object.freeze({
  1: 'fallo', 3: 'revision', 4: 'sin_aislamiento', 5: 'runner_no_disponible', 6: 'sin_clave', 7: 'modo_configuracion', 8: 'riesgo_no_declarado',
  9: 'bajada_sin_aprobar', 10: 'piso_modelo', 11: 'sin_herramientas', 12: 'sin_proveedor', 15: 'paquete_del_proveedor', 17: 'firma_cambiada',
});

/** @param {unknown} codigo @returns {Explicacion} */
export const explicar = (codigo) => (Object.hasOwn(EXPLICACIONES, String(codigo)) ? EXPLICACIONES[String(codigo)] : EXPLICACIONES.desconocido);

/** El código que encabeza un detalle («ALCANCE-FUERA: …»), si tiene entrada. @param {unknown} detalle @returns {string|null} */
export function codigoDelDetalle(detalle) {
  const c = /^([A-Z]+(?:-[A-Z]+)+):/.exec(String(detalle ?? ''))?.[1] ?? '';
  return Object.hasOwn(EXPLICACIONES, c) ? c : null;
}

/** La frase de la ruta técnica para una tarea en pausa. @param {{ motivo?: unknown, detalle?: unknown }} t */
export function motivoTecnico(t) {
  const c = codigoDelDetalle(t.detalle) ?? String(t.motivo ?? '');
  return (Object.hasOwn(EXPLICACIONES, c) ? EXPLICACIONES[c].tecnico : undefined) ?? String(t.motivo ?? '');
}

/**
 * Un texto que ya existía, para quien no programa: en una línea, acotado, sin códigos internos ni el consejo de forzar un paso.
 * @param {unknown} texto @param {number} [max]
 */
export function sinCodigos(texto, max = 500) {
  const t = String(texto ?? '').replace(/, y --force no lo cambia/g, '')
    .replace(/[^.()\n]*--force[^.()\n]*\.(?=\s|$)/g, ' ').replace(/\s*\([^()]*--force[^()]*\)/g, '').replace(/^.*--force.*$/gm, ' ')
    .replace(/[\p{Cc}\p{Cf}]+/gu, ' ')
    .replace(/(^|[\s(])[A-Z]{2,}(?:-[A-Z]+)+:\s*/g, '$1')
    .replace(/\s*\(CA-\d{3}-\d{2}(?:\s*(?:,|y|a)\s*CA-\d{3}-\d{2})*\)/g, '').replace(/\bCA-\d{3}-\d{2}(?:\s*(?:,|y|a)\s*CA-\d{3}-\d{2})*/g, 'una condición de la especificación')
    .replace(/\s+/g, ' ').replace(/^[✗⚠]\s*/, '').trim();
  return t.length > max ? `${t.slice(0, max - 1)}…` : t;
}

/**
 * Qué pasó, por qué y qué hacer, en líneas. `hacer` sustituye al de la tabla cuando se sabe el paso exacto.
 * @param {unknown} codigo @param {{ mensaje?: unknown, hacer?: string, sangria?: string }} [o]  `mensaje`: el original, que se cita si aporta algo
 * @returns {string[]}
 */
export function lineasClaras(codigo, o = {}) {
  const e = explicar(codigo);
  const s = o.sangria ?? '  ';
  // Un mensaje que ya decía qué hacer sabe más que la tabla: su orden exacta manda
  const [dato, exacto] = (e.conDato ? sinCodigos(o.mensaje, 900) : '').split(/\s*Qué hacer: /);
  return [e.que, `${s}Por qué: ${e.porque}${dato ? ` ${dato}` : ''}`, `${s}Qué hacer: ${o.hacer ?? exacto ?? e.hacer}`];
}

/** Lo que del detalle hace falta para decidir. @param {string|null} codigo @param {string} motivo @param {string} detalle @returns {string[]} */
function datosDeLaPausa(codigo, motivo, detalle) {
  const cita = (/** @type {string} */ titulo, /** @type {string|undefined} */ t, max = 400) => (t && sinCodigos(t, max) ? [`${titulo}: ${sinCodigos(t, max)}`] : []);
  // Si el detalle deja de tener esta forma, se cita entero: callar un dato que hace falta para decidir sería peor
  const oEntero = (/** @type {string[]} */ l) => (l.length > 0 ? l : cita('Dato', detalle));
  if (codigo === 'NOTA-CONTRADICE') return oEntero(cita('Lo que dice', /contradice lo que firmaste: ([\s\S]*?)\.? La nota se ha retirado/.exec(detalle)?.[1]));
  if (codigo === 'FALTA-CONTEXTO' || codigo === 'NO-PUEDO') return oEntero(cita('Lo que dice', /(?:le falta información|no puede hacer la tarea): ([\s\S]*?)\.? De la especificación y del plan/.exec(detalle)?.[1]));
  // Los importes, sin la orden que los sigue: la dice «Qué hacer»
  if (motivo === 'presupuesto') return cita('Dato', detalle.split(/ (?:Para seguir, amplía|No se inicia ninguna llamada más)/)[0]);
  if (codigo === 'ALCANCE-FUERA') return oEntero(cita('Archivos', /que declara la tarea: ([\s\S]*?)\. Ese cambio no se escribió/.exec(detalle)?.[1]));
  if (codigo === 'ARCHIVO-NO-CABE') return oEntero(cita('Archivo', /^ARCHIVO-NO-CABE: ([\s\S]*?) no cabe entero/.exec(detalle)?.[1]));
  if (motivo === 'dependencias') {
    const l = [
      ...cita('Quiere cambiar', /alguna herramienta ejecuta sola \(([\s\S]*?)\)\. El cambio/.exec(detalle)?.[1]),
      ...cita('Quiere conectarse a un sitio de internet nuevo', /que no está autorizado \(([\s\S]*?)\)\. El cambio/.exec(detalle)?.[1]),
      ...cita('Contenido que no se pudo revisar', /de más de 1 MB: ([\s\S]*?)\)\. El cambio/.exec(detalle)?.[1]),
    ];
    return oEntero(l);
  }
  return explicar(codigo ?? motivo).conDato ? cita('Dato', detalle) : [];
}

/**
 * Una tarea en pausa, para quien no programa.
 * @param {{ taskId: string, motivo?: unknown, detalle?: unknown }} t @returns {string[]}
 */
export function lineasDePausa(t) {
  const detalle = String(t.detalle ?? '');
  const codigo = codigoDelDetalle(detalle);
  const motivo = String(t.motivo ?? '');
  const conocido = codigo ?? (Object.hasOwn(EXPLICACIONES, motivo) ? motivo : 'desconocido');
  const [que, porque, hacer] = lineasClaras(conocido);
  return [`Tarea ${t.taskId}. ${que}`, porque, ...datosDeLaPausa(codigo, conocido, detalle).map((l) => `  ${l}`), hacer];
}
