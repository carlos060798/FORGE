# Verificación: 2026-12-04-perfil-esencial-solo-lo-que-usa

Fecha: 2026-12-04. Escrita por quien implementa (sin revisión independiente). Windows 11, Node 24; Linux no verificado.
Rojo: commit `fe8ba81`. Prueba: `tests/perfil-esencial-medido.test.js`, sobre instalaciones reales en carpetas temporales.

Medida: antes, 14 agentes, 31 skills y 469 líneas de configuración; después, 6 agentes, 9 skills y unas 170 líneas (topes de la prueba: 6, 9 y 180).

| Criterio | Estado | Prueba |
|---|---|---|
| CA-001-01 | Cumplido | «exactamente los agentes activos…», «codex recibe solo…», «lo que activa un preset pedido también se instala». La plantilla (`--template`) sin prueba propia |
| CA-001-02 | Cumplido | «toda skill que las órdenes esenciales mandan usar está instalada» |
| CA-001-03 | Cumplido | «cada valor de la configuración corta es el de la completa, y el motor lee lo mismo» |
| CA-001-04 | Cumplido | «topes de tamaño» |
| CA-002-01 | Cumplido | «el perfil completo trae todo, incluida la configuración completa» |
| CA-002-02 | Cumplido para agentes y skills de Claude Code | «una instalación anterior no pierde nada». Las skills generadas de comandos fuera del perfil en otras herramientas no se refrescan (igual que antes) |
| CA-002-03 | Cumplido para órdenes y skills | «lo instalado que nombra una skill o un agente ausente dice cómo instalarlo» (solo nombres entre acentos graves). Los textos de los agentes no se revisan |
| CA-002-04 | Cumplido | «el diagnóstico avisa de un agente activado que no está instalado» |
| CA-002-05 | Cumplido | «el resumen no afirma que no se omitió nada» |

## Pruebas existentes cambiadas a propósito

Fijaban que la instalación por defecto trae todos los agentes y skills. Las que comprueban propiedades de todos piden ahora `--perfil completo` (`agentes-nativos`, `skills-solo-claude`, `skills-conformes` CA-002-03b, `instalacion-anfitrion`, `instalador-invertido` CA-002-01); las que describen el esencial esperan su contenido exacto (`instalacion-equivalencia`, `instalacion-integraciones`, `instalador-invertido` CA-001-03 y CA-002-02). La prueba nueva se corrigió tras el rojo en su lector de YAML y en la lista de claves omitidas (tres de `calidad` sin lector).

## Detectado y no corregido

- El lector de `llm:` deja el comentario pegado al valor; quien consume `cache` lo quita, pero un `model:` con comentario llegaría con él (la configuración instalada no lo lleva).
- Plantillas y documentación en `.sdd/` sin recortar. El plugin se distribuye entero.
