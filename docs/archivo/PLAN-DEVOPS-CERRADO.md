# DevOps en Fragua 2.0: qué hay y qué no se construye

> Tipo: Plan cerrado
> Última revisión: 2026-12-09
> Estado: **el plan de DevOps y revisión con IA no se ejecuta en 2.0.** Este documento resume los planes anteriores y los sustituye; ninguno estaba aprobado.

Fragua es un método con especificación y pruebas, no una plataforma de entrega. **No hay motor de despliegue**: lo que se ofrece para publicar son instrucciones a un asistente, y ningún código impide publicar si no las sigue.

## Lo que hay

| Qué | Dónde | Qué es |
|---|---|---|
| Despliegue y reversión | `skills/vercel-deploy` | Skill opcional (perfil completo). Sirve con cualquier destino; solo Vercel tiene guion, sin probar contra el servicio real |
| Contrato de despliegue | `plantillas/plan.md` | Entornos, criterio de éxito, vuelta atrás, señales, secretos y quién confirma |
| Órdenes de chat | `/sdd.desplegar`, `/sdd.release`, `/sdd.canary` | Instrucciones al modelo, sin motor detrás |
| Flujos del propio repositorio | `.github/workflows` | Pruebas, análisis de código y de secretos, y publicación manual. Que estén escritos no demuestra que hayan pasado en el servidor |

Regla que se mantiene: **toda acción sobre producción la confirma una persona**, también la reversión.

`deploy-vercel` queda retirada como skill propia: es un alias de `vercel-deploy` que se conserva una versión. Quien ya la tiene instalada no pierde nada, porque actualizar no borra. Una instalación nueva por defecto no trae ninguna de las dos; se añaden con `fragua update --perfil completo`.

## Lo que NO se construye

No entra en 2.0. Volver a proponerlo exige que una persona lo apruebe con una especificación propia y que haya uso medido que lo pida.

- **Skills del plan anterior:** guardian-git, verificar-commits, revision-previa-pr, etiquetado-release, salud-repositorio, revision-de-codigo, revision-de-seguridad, auditoria-ci, cadena-suministro, rama-release-y-backport, biseccion-por-prueba, despliegue progresivo, presupuesto-error y plan-infraestructura.
- **Revisión de código con IA como producto:** una orden propia para revisar un cambio y publicar revisiones con veredicto en una petición de cambios.
- **Más plataformas:** Bitbucket, Azure DevOps, Gitea u otras además de las integraciones que ya existen.
- **Motor de componentes:** un registro de módulos opcionales que se activen por nivel.
- **Motor de despliegue:** aplicar infraestructura en una nube con huella y rol temporal. La especificación `.sdd/especificaciones/2026-10-14-despliegue-con-aprobacion/spec.md` sigue en borrador y sin aprobar.
- **Guiones propios para otros destinos** de publicación además del de Vercel.
