# ADR-55: El perfil esencial instala solo lo que sus comandos usan

> Estado: aceptada  # propuesta | aceptada | obsoleta | reemplazada-por-ADR-XX
> Aceptada por el dueño en conversación el 2026-12-03 («recomendaciones», sobre el plan de cierre); anotada por Claude.
> Fecha: 2026-12-04
> Spec relacionada: 2026-12-04-perfil-esencial-solo-lo-que-usa. Amplía ADR-24 (que solo reducía los comandos)
> Autor: Claude (pendiente de aceptación por el dueño)

## Contexto

ADR-24 dejó el perfil esencial en seis comandos, pero seguían llegando los 14 agentes (ocho desactivados), las 31 skills y la configuración de ejemplo de 469 líneas.

## Decisión (propuesta)

1. `core/instalacion/perfiles.js` declara por perfil los comandos, los agentes, las skills y el archivo de configuración. En el esencial: los seis agentes activos en lean y nueve skills (las que citan sus comandos más `vercel-deploy`, que `deploy-vercel` necesita).
2. Además se instalan los agentes que activen la configuración del proyecto, el preset o la plantilla pedidos, y la skill `descubrir-idea` a la persona «guiado».
3. Lo ya instalado no se pierde ni se queda viejo: `update` (o repetir `init`) refresca lo que ya estaba fuera del perfil. Nunca se borra.
4. El esencial escribe `configuracion-ejemplo/sdd.config.esencial.yaml` (unas 170 líneas), con los mismos valores que la completa; omite `control_versiones`, `figma`, `mapeos`, `compresion`, las descripciones de agente y tres claves de `calidad` sin lector. La lista de rutas protegidas es idéntica. Una configuración existente no se toca.
5. Los textos instalados que nombran algo ausente dicen cómo instalarlo; `doctor` avisa de un agente activado que no está.

## Alternativas consideradas

- **A. Recortar la configuración quitando comentarios al instalar**: rechazada. Un recorte automático de YAML puede cambiar un valor sin que se vea; un segundo archivo con una prueba de igualdad es comprobable.
- **B. Borrar en `update` lo que sobra de instalaciones anteriores**: rechazada. Fragua no puede saber si la persona lo usa o lo editó.
- **C. Instalar las skills bajo demanda**: rechazada por ahora. Exige que el modelo ejecute una instalación a mitad de una tarea.

## Consecuencias

- Una instalación nueva sin opciones ya no trae `revisor`, `critico`, `seguridad` y demás: quien los quiera activa y actualiza, o pide `--perfil completo`. Es un cambio de lo que `init` instala por defecto, como ADR-24.
- Hay dos archivos de configuración que mantener; `tests/perfil-esencial-medido.test.js` falla si divergen.
- Las plantillas y la documentación copiadas a `.sdd/` no se reducen.
- Sin medir en una herramienta real que ninguna orden esencial eche de menos algo.

## Cuándo revisitar

Si en uso real una orden esencial pide a menudo algo que no está, se añade a la lista.
