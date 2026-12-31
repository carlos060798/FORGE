# Tutorial: un sistema de notas de colegio, de la idea al programa

> Tipo: Tutorial

Recorrido real del 2026-12-08 en Windows 11 con Claude Code, construyendo con la suscripción (**experimental**: gasta el cupo de tu plan y las condiciones de uso de cada proveedor sobre este modo no están aclaradas). Los fragmentos de código salen de los archivos y registros de esa prueba; la orden del chat va resumida y se lanzó sin interfaz. Fue **una** construcción, con intervenciones a mano que se cuentan aquí (la constitución y tres tareas): no esperes que la tuya sea igual.

En cada paso se indica dónde se escribe: **TERMINAL** (la ventana de órdenes) o **CHAT** (el panel de la herramienta). Abre siempre la carpeta del proyecto, no la de arriba.

> **Hoy no es igual** (revisado el 2026-12-30 contra la 5.0.0-beta.4; el recorrido no se repitió). `fragua init` instala la ruta guiada: empieza por `/forge` y se firma una sola vez; los pasos de aquí son los de la técnica (`--ruta tecnico`). La terminal dice por qué se paró una tarea, y un dato que falte se da con `fragua resume --nota`.

## 1. Preparar el proyecto

**TERMINAL**, en una carpeta nueva:

```
git init
fragua init --integracion claude
fragua config set llm.provider suscripcion-claude
fragua doctor
```

`init` pregunta con qué construir si no hay nada configurado y no elige por ti.

## 2. Contar la idea

**CHAT**:

```
/sdd.especificar Sistema de notas para un colegio pequeño, de uso local en un solo equipo. Quiero registrar estudiantes, materias por grado y notas de cuatro periodos (0,0 a 5,0), poder corregirlas, saber quién aprueba (3,0 o más), ver boletines y quién va reprobando, desde una pantalla web sencilla. Sin cuentas, sin internet y sin instalar librerías. Las pruebas pueden correr en mi equipo.
```

Salió una especificación con 21 criterios de aceptación. **Léela antes de aprobar.** Aquí había dos decisiones que la persona tenía que revisar: un 2,95 se redondea a 3,0 y aprueba, y los estudiantes no se pueden editar ni borrar.

En esta prueba, el guardián bloqueó la creación de la constitución provisional del proyecto. Se creó a mano:

```
copy .sdd\plantillas\constitucion.md .sdd\memoria\constitucion.md
```

Es la plantilla sin rellenar: sirve para seguir, no describe tu proyecto.

## 3. Aprobar, planificar y repartir en tareas

| Dónde | Orden |
|---|---|
| TERMINAL | `fragua aprobar spec` (tecleas el código que aparece) |
| CHAT | `/sdd.planificar`, y si te convence, `/sdd.planificar aprobar` |
| CHAT | `/sdd.tareas` |
| TERMINAL | `fragua aprobar spec` otra vez: así la firma cubre el plan, las tareas y, si las pruebas van en tu equipo, las órdenes de prueba |

En esta prueba la especificación acabó pidiendo las pruebas en Docker (`pruebas_en: docker`) y todo se probó en contenedor; por eso la segunda firma no cubrió las tareas, que se crearon después.

La aprobación es tuya: ningún asistente debe hacerla por ti. Salieron ocho tareas, de «validar los datos» a «pantalla web».

Una tarea se escribe así (fragmento de la segunda):

```
## T002 — Calcular promedios, boletín y reprobando
- Promedio en enteros: floor((2s+n)/(2n)), s = suma de décimas, n = notas registradas.
- Estados: n=4 «Aprueba» (>=30) o «Reprueba»; n 1-3 «Va aprobando» o «Va reprobando»; n=0 «Sin notas».
```

## 4. Construir

**TERMINAL**:

```
fragua run
```

Por cada tarea el motor escribe pruebas, comprueba que fallan, escribe el código y las vuelve a ejecutar. De la tarea anterior salió este código:

```js
const suma = registradas.reduce((total, decimas) => total + decimas, 0);
// Redondeo con la mitad hacia arriba, sin operar con decimales binarios.
const promedio = Math.floor((2 * suma + cantidad) / (2 * cantidad));
const aprueba = promedio >= MINIMO_PARA_APROBAR_EN_DECIMAS;
```

y esta prueba, que cita el criterio que cubre:

```js
it('CA-004-02: 3,0+3,0+3,0+2,8 se muestra 3,0 y aprueba', () => {
  const fila = filaCon(['3,0', '3,0', '3,0', '2,8']);
  assert.equal(fila.promedio, '3,0');
  assert.equal(fila.estado, 'Aprueba');
});
```

Poner la nota en décimas enteras evita que 2,95 se calcule mal.

## 5. Cuando se detiene

La quinta tarea se pausó tres veces con el aviso de que no se había escrito ninguna prueba válida. **El aviso no decía la causa.** Estaba en `.sdd/events.jsonl`:

```
"type":"ciclo:contenido_rechazado" … "ruta":"pruebas/api.test.js","tipo":"destino","destino":"ejemplo.com"
```

El control de seguridad rechaza archivos que nombran direcciones de internet nuevas. Se resolvió abortando esa tarea, añadiendo a mano en `tareas.md` (en tres tareas) que no se escribiera ningún dominio y lanzando otra sesión. No hubo una aprobación nueva: con las pruebas en Docker no se exigió. Si algo se pausa:

- `fragua status` dice qué tarea espera.
- `fragua resume` sin más argumentos muestra las opciones y no gasta.
- Mira `.sdd/events.jsonl` antes de elegir «continuar»: reintentar a ciegas gasta cupo.
- No uses «aceptar» para salir del paso: da la tarea por buena sin haberlo comprobado.

## 6. Cuánto consumió

29 llamadas y 874.436 tokens contados, en dos sesiones. Aquel día el tope se contaba por sesión y por eso no frenó. Después se cambió: ahora son 60 llamadas y 600.000 tokens **por proyecto y día**, así que una construcción como esta pediría dos días o subir el tope. Subirlo lo haces tú en tu terminal, tecleando un código (`fragua config set suscripcion.llamadas_dia <N>`); las variables `FRAGUA_BUDGET_CALLS` y `FRAGUA_BUDGET_TOKENS` solo lo bajan.

## 7. Probar el programa y no fiarse

Al terminar quedó un `iniciar.cmd` que abre la aplicación en el navegador. Pasaron 159 pruebas, **y aun así** una revisión posterior encontró cosas que las pruebas no vieron:

- las rutas construidas no son las del plan;
- la lista de quienes van reprobando no muestra un dato que la especificación pedía;
- borrar una nota no pide confirmación.

Recorre tú los criterios de la especificación en la pantalla, con datos inventados, antes de usarlo con datos reales. Detalle y límites en la [evidencia de pruebas](EVIDENCIA-DE-PRUEBAS.md).
