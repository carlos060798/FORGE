---
spec_id: 2026-12-04-aislamiento-so-declarado
fecha_verificacion: 2026-12-02
veredicto: CUMPLE  # spec en borrador; la brecha C-05 queda PARCIAL
---

# Verificación: aislamiento de sistema operativo declarado (C-05)

Pruebas: `tests/aislamiento-so-declarado.test.js` (5), vistas en rojo (módulo inexistente) antes del código. Sin regresión en `sandbox-runtime`, `sandbox-politica`, `garantia-evidencia`, `integraciones-aislamiento`.

| CA | Prueba | Estado |
|---|---|---|
| CA-001 | `calcularGarantia` con `aislamiento: 'aislado-so'` da G1/G0 en todas las combinaciones; con `aislado`, G2 sigue posible; `local`, G1 | verificado |
| CA-002 | `LIMITES_AISLADO_SO` es/en en `core/sandbox/aislamiento-so.js` | verificado (texto; aún no se imprime en ninguna salida porque el nivel no se puede producir) |
| CA-003 | `sandbox.runtime: srt` autorizado, con y sin Docker: salida 4, causa `aislamiento_so_no_disponible`, «no se ejecutó nada», ningún `docker run` | verificado con DockerCli falso; por la CLI real no se ejecutó |
| CA-004 | sin autorizar: `runtime_no_permitido` como hoy | verificado |

## Lo que NO se hizo y por qué
El mecanismo (`@anthropic-ai/sandbox-runtime`, spike `2026-12-02-aislamiento-sin-docker/spikes/srt.md`) exige instalar un paquete con Node ≥22.12 y, en Windows, una instalación con elevación o un backend que requiere Node 24.21+ y una compilación concreta de Windows. Las reglas prohíben instalar en el sistema, así que **no hay ejecutor `aislado-so`**: ningún código del modelo se ejecuta fuera del contenedor. Quedan sin hacer de la spec de diseño: CA-001-01 (campo `aislamiento` en la evidencia firmada: cambiaría `VERSION_EVIDENCIA`), CA-001-03 en salidas, CA-001-04, CA-002-02 (con Docker presente, usar Docker: hoy se detiene con 4, más conservador), CA-002-04, CA-003 (sondas), CA-004 (`doctor`) y CA-005 (documento de uso). La interfaz prevista del ejecutor está en la cabecera de `core/sandbox/aislamiento-so.js`.
