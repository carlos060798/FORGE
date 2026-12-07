# Especificación: los documentos de la beta dicen lo que la beta hace

> Estado: borrador (pendiente de aprobación del dueño; ningún agente la marca)
> Fecha: 2026-12-05
> Origen: la revisión final por agentes de la beta pública (2026-12-05) halló documentos enlazados desde la portada que describían una versión anterior, daban una instrucción de instalación equivocada o contradecían al código.

## 1. Contexto y motivación

Quien descarga la beta llega a la lista de problemas conocidos, a la guía de migración y a la página de estado. Varias frases venían de otra versión: otra rama y otro commit, el nombre de paquete antiguo, límites ya corregidos presentados como abiertos y protecciones que el programa sí tiene presentadas como ausentes. Un documento desfasado hace que alguien instale lo que no es, o que confíe o desconfíe de lo que no corresponde.

## 2. Objetivo

Cada afirmación vigente sobre la beta coincide con lo que el programa hace o con una medición fechada y atada a un commit. Lo que no se hizo se dice. La revisión final por agentes queda escrita como lo que es.

## 3. Requisitos y criterios de aceptación

- **CA-001-01** La lista de problemas conocidos dice qué versión describe y en qué fecha se revisó, y no se presenta como la de una rama y un commit anteriores a la beta.
- **CA-001-02** Ningún documento vigente de instalación o de problemas recomienda instalar el paquete anterior ni usar órdenes que la beta ya no instala.
- **CA-001-03** Lo que la lista dice sobre qué archivos puede editar un agente coincide con lo que responde el guardián.
- **CA-001-04** Lo que la lista dice sobre qué archivos pausan una tarea coincide con la validación de rutas del ciclo.
- **CA-001-05** Cada entrada tiene un identificador único; las corregidas se marcan como corregidas y las que siguen abiertas no dicen mediciones superadas.
- **CA-002-01** La página de estado recoge las mediciones más recientes con su commit, y dice que las correcciones posteriores no están cubiertas por ellas.
- **CA-003-01** La lista de publicación, el inventario de agentes, la introducción y la guía de migración describen el estado de la beta.
- **CA-003-02** Ningún documento vigente dice que algo se comprobó en un sistema en el que no consta ninguna medición.
- **CA-003-03** Los registros de decisiones usan el vocabulario de estados declarado; ninguno cambia a aceptado.
- **CA-004-01** Se dice con claridad qué parte de la fase de calidad y plataformas no se hizo.
- **CA-005-01** La revisión final por agentes queda registrada por rol, declarando que no es una aprobación del dueño ni una revisión humana.

## 4. Fuera de alcance

Cambiar el comportamiento del programa. Aprobar especificaciones o aceptar decisiones. Publicar. Volver a medir la suite completa (la mide la sesión principal). Los documentos de historia (registro de cambios antiguo, informes, archivo, guía desde cero fechada), salvo una nota que evite una lectura falsa.

## 5. Riesgos

Una cifra atada a un commit se queda vieja con la siguiente corrección: por eso cada cifra lleva su commit. Otras ramas tocan a la vez la portada, la matriz de herramientas y las garantías: los cambios allí se limitan a la frase afectada.
