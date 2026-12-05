# ¿Qué pasa si algo sale mal? Guía de recuperación

> Tipo: Guía · Última revisión: sin registrar (este documento no lleva fecha ni commit de revisión)

Para quien no es técnico: qué puedes recuperar, qué no, y a quién preguntar. Lo que solo describe el comportamiento esperado de un comando, sin que se haya ejecutado de extremo a extremo, se marca como **no verificado**. Para un síntoma concreto (un mensaje, un código de salida), ve a [TROUBLESHOOTING.md](TROUBLESHOOTING.md).

---

## Premisa: qué protege y qué no

Fragua no guarda tu código por su cuenta. Lo que te permite volver atrás es **Git**, y solo si lo usas:

- Si haces commit con frecuencia, puedes volver a cualquier commit (`git log`, `git checkout`).
- Si además haces push a un remoto (GitHub u otro), hay una copia fuera de tu equipo.
- Si no haces commit, un cambio mal hecho puede no tener vuelta atrás. **Haz commit antes de lanzar `/sdd.implementar`.**
- Lo que Fragua sí deja es un registro en `.sdd/` (spec, plan, tareas, aprobaciones en `.sdd/aprobaciones.jsonl`, gasto y eventos del ciclo en `.sdd/motor/`). Son archivos de tu proyecto: léelos, nadie más los custodia.

Sin Docker, una especificación que pide aislamiento (o que no declara `pruebas_en`) no ejecuta nada y se detiene con el código 4. Con `pruebas_en: equipo` y la especificación aprobada, las pruebas se ejecutan **en tu equipo, sin aislamiento** (ver [TROUBLESHOOTING.md](TROUBLESHOOTING.md)).

---

## Escenario 1: «El ciclo se detuvo a mitad»

El ciclo verificado se **pausa** cuando no puede seguir solo (dependencia nueva, configuración protegida, sin progreso, tope de gasto, Docker apagado). Mientras no decidas, no gasta nada.

1. `fragua status` dice en qué paso está y si hay una tarea esperando.
2. `fragua resume` lista lo pendiente sin gastar; `fragua resume --decision continuar|aceptar|abortar` lo decide.
3. Qué significa cada pausa y qué hacer: [PRIMEROS-15-MINUTOS.md](PRIMEROS-15-MINUTOS.md) y [TROUBLESHOOTING.md](TROUBLESHOOTING.md).

## Escenario 2: «Cambié de idea a mitad del proceso»

- Las especificaciones y planes anteriores siguen en `.sdd/especificaciones/`; una spec nueva no borra la anterior.
- El código que ya se escribió está en tu árbol de trabajo. Si lo habías confirmado con Git, vuelve a ese commit; si no, no hay copia de Fragua (ver la premisa).
- Para cambiar los principios del proyecto, `/sdd.constitucion` (perfil completo). Ratificar la constitución es decisión tuya: Fragua no la ratifica por ti.
- Un consejo práctico que **no es una función de Fragua**: trabaja los cambios grandes en una rama de Git, para poder volver a la anterior.

## Escenario 3: «Quiero deshacer un cambio»

Con Git: `git revert <commit>` crea un commit que lo deshace; `git checkout <commit> -- <archivo>` recupera un archivo. Solo funciona para lo que estaba en un commit. Fragua no tiene una orden propia de «deshacer».

## Escenario 4: «El despliegue falló»

`/sdd.desplegar` pide confirmación explícita antes de publicar (hay que responder `desplegar`). Cómo se comporta con una plataforma real (Vercel, Netlify, Railway, etc.) **no se ha verificado de extremo a extremo** ([ESTADO-ACTUAL.md](ESTADO-ACTUAL.md)). Si falla:

- Lee el mensaje de la plataforma: lo habitual es una variable de entorno que falta o un error de compilación, y eso se arregla en el proyecto, no en Fragua.
- Tu código sigue en tu equipo y, si hiciste push, en tu remoto. Un despliegue fallido no borra nada de eso.
- Para volver a una versión anterior, usa Git y vuelve a desplegar. Las condiciones de cobro, límites y plazos de cada plataforma las fija esa plataforma: consúltalas allí, no aquí.

## Escenario 5: «Un cliente dice que algo no funciona»

Describe el problema con exactitud (qué hizo, qué esperaba, qué vio) y pásalo a una tarea nueva con su prueba: si el fallo se puede reproducir con una prueba que falla, el ciclo verificado puede arreglarlo con esa prueba como criterio. Sin una forma de reproducirlo, no hay nada que verificar. No se ha medido con qué frecuencia el ciclo logra arreglarlo solo.

## Escenario 6: «¿Y si alguien hackea mi sitio?»

Fragua reduce riesgos, no los elimina:

- Los secretos en lo que escribe el modelo se rechazan (garantía G13 de [GARANTIAS-Y-LIMITES.md](GARANTIAS-Y-LIMITES.md)).
- El agente de seguridad revisa el código, pero es un modelo y puede dejarse cosas.
- Nada de esto sustituye una auditoría de seguridad independiente.
- Si pasara algo, Git te dice quién cambió qué (si hiciste commit) y puedes volver a una versión anterior.

## Escenario 7: «Mi cliente necesita cumplir una norma (GDPR, HIPAA…)»

`/sdd.compliance` existe como comando de la metodología. Que su resultado **cumpla** la norma no está verificado y no es asesoría legal: consulta a una persona cualificada.

## Escenario 8: «Pasó algo raro, no sé qué está mal»

Ejecuta en una terminal (no existe `/sdd.doctor` dentro de Claude Code):

```bash
fragua doctor
fragua status
```

`doctor` comprueba Node, la clave del proveedor, Docker, los hooks, la configuración y el proveedor, y acaba con una sección «Siguiente paso». Lo que no funciona y es accionable cuenta como problema; lo opcional que falta se marca como información. Ejemplo ilustrativo (los números y versiones cambian en cada equipo):

```
✓ Node 24.x (>=20 requerido)
⚠ ANTHROPIC_API_KEY no está definida — los agentes LLM no funcionarán
✓ Docker disponible
```

---

## Resumen: qué depende de qué

| Problema | Qué lo hace reversible | Condición |
|----------|------------------------|-----------|
| El ciclo se pausó | `fragua resume --decision …` | Que decidas tú; no gasta mientras esperas |
| Cambié de idea | Git (una rama o un commit anterior) | Que hayas hecho commit antes |
| Un cambio mal hecho | `git revert` o `git checkout` | Que ese cambio esté en un commit |
| Despliegue fallido | Corregir y repetir `/sdd.desplegar` | Que el error se pueda corregir en el proyecto |

## Si necesitas ayuda

Describe el problema a Claude con el contenido de `.sdd/` (spec, plan, tareas) y la salida de `fragua doctor` y `fragua status`. Eso le da contexto, pero no garantiza que pueda arreglarlo. Problemas conocidos: [PROBLEMAS-CONOCIDOS.md](PROBLEMAS-CONOCIDOS.md).
