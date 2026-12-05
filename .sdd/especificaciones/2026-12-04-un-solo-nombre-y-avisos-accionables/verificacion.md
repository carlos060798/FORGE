# Verificación: 2026-12-04-un-solo-nombre-y-avisos-accionables

Fecha: 2026-12-04. Escrita por quien implementa (sin revisión independiente). Windows 11, Node 24; Linux no verificado.
Rojo: commit `c64dd91`. Código: commit `aad257b`. Prueba: `tests/un-solo-nombre.test.js`.

| Criterio | Estado | Prueba o motivo |
|---|---|---|
| CA-001-01 | Cumplido en `cli/` y `core/`, con exclusiones declaradas | «la CLI y el motor dicen Fragua…», sobre las cadenas del código analizado. La carpeta `guardian/` no se revisa |
| CA-001-02 | Cumplido para el proveedor en el diagnóstico; el resto lo cubren `tests/entorno-fragua.test.js` | «el nombre antiguo de las variables sigue funcionando» |
| CA-002-01 | Cumplido en instalación, diagnóstico y configuración | «ningún aviso va sin su qué hacer». Comprueba que hay segundo texto, no que sea el consejo acertado |
| CA-002-02 | Cumplido para cuatro casos | Tres de `doctor` y uno de `init` |

## Exclusiones (siguen con el nombre anterior)

- `cli/comandos/aprobar.js` y `cli/comandos/guardian.js`: los integra otro trabajo en curso. Hay que pasarlos por la misma regla al fusionar.
- Contenido generado o publicado y sus marcas: `cli/export.js`, `core/adapters/speckit-adapter.js`, `core/agents-md.js`, `core/agent-registry.js`, textos publicados en `core/integraciones/publicacion.js` y `proveedores/gitlab.js`.
- Textos que lee un modelo: `core/ciclo/herramientas-coder.js`, `core/integraciones/confianza.js`, descripciones de las herramientas MCP.
- `core/instalacion/guardian-claude.js` y `hooks-anfitrion.js`: forma de órdenes que se reconoce después. `core/evidencia/cadena.js`: un texto dentro de informes.
- Los avisos de las integraciones externas y de la ejecución (`fragua run`) cambian de nombre, pero no se exige en ellos la línea «Qué hacer».

## Pruebas existentes cambiadas

Aserciones que fijaban el nombre anterior en un mensaje, ahora con el nuevo: `integraciones-revision1`, `integraciones-revision2`, `aprobaciones-identidad`, `sandbox-runtime`, `puesta-al-dia-revision` (incluido el nombre que exporta `VARIABLE_RUNTIMES`), `corte-real`, `mantenimiento`. Las que prueban que la variable antigua sigue funcionando no se tocaron. La prueba nueva se completó tras el rojo con las subórdenes que faltaban en su lista.

## Observado

- Dos pruebas fallaron una vez con la máquina cargada y pasaron aisladas: `integraciones-extremo-a-extremo` («dos aprobar simultáneos») y `verificar-mutacion` («el archivo registrado va redactado»). `tests/verificar-mutacion.test.js` no llegó a terminar entero dentro del límite de 175 s.
- `tests/ciclo-mutacion.test.js` no se ejecutó tras este cambio.
