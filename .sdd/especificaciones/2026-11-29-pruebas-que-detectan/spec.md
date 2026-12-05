---
id: 2026-11-29-pruebas-que-detectan
titulo: "Pruebas que detectan: endurecer las pruebas que no discriminaban"
tamano: mediano
estado: borrador
creada: 2026-11-29
autor: humano
---

# Especificación: Pruebas que detectan

> **Estado: borrador, sin aprobar.** La aprobación es del dueño; ningún agente la marca. Origen: `docs/analisis/INFORME-GENERAL-2026-11-28.md` (§3.5 y la tabla de mutaciones del barrido de calidad). Esta entrega solo toca `tests/`.

## Criterios de aceptación

- **CA-P01** `tests/garantias-documentadas.test.js` exige que cada prueba enlazada en `docs/GARANTIAS-Y-LIMITES.md` sea el título de un `test()/it()/describe()` real (no `skip`/`todo`, no un comentario) con al menos un `assert` en el cuerpo, y que G1…Gn sean consecutivas y sin repetir. Una prueba de la prueba (fixtures: cuerpo vacío, comentario, `skip`, `todo`, solo en una cadena, assert de otro test) debe ser rechazada.
  - Excepciones declaradas en el propio archivo: huecos de numeración G48 y G49 (nunca escritos); título de plantilla con `${…}` (`proyecto-hostil` «control negativo…»); `puertas-verificar` «comando con operador de shell» afirma mediante el ayudante local `rechaza`.
- **CA-P02** `limitarNivel(x, max)` nunca supera `max` ni sube un nivel inferior (`tests/niveles.test.js`).
- **CA-P03** `validarRuta` rechaza con motivo exacto (ya cubierto por `ciclo-protocolo`, `ciclo-tercera-pasada`, `ciclo-hallazgos`); se añade el enlace simbólico a un archivo (dentro o fuera) con motivo `enlace_simbolico`. Se salta (`noVerificado`) donde la plataforma no permite crear enlaces simbólicos de archivo.
- **CA-P04** CircuitBreaker: solo el nivel `sandbox` bloquea; `local`, `confirmado`, sin archivo, corrupto y desconocido no (`tests/circuit-breaker-niveles.test.js`). La violación de ADR por el hook ya la cubre `tests/guarda-adr-arquitectura.test.js`.
- **CA-P05** Guards `discovery→ir` (`ir_generado`), `design→spec` (`product_design_aprobado`) y el umbral de 10 caracteres del motivo de `--force` (`tests/state-machine-guards.test.js`).
- **CA-P06** Evidencia: un informe copiado con otro nombre da el error `duplicado` (`tests/evidencia-cadena.test.js`).
- **CA-P07** Los tres tests de candado huérfano (`ciclo-datos`, `ciclo-hallazgos`, `ciclo-tercera-pasada`) afirman que el candado se retiró (contenido propio) y que al liberar no queda archivo.
- **CA-P08** `tests/performance.test.js` mide el código real (`AgentRegistry.load`, `evaluarComando`, `limpiarTypeScript`) con la mediana de repeticiones frente a una referencia del mismo proceso, sin umbrales absolutos.
  - **Retirado, con su razón:** leer los comandos y las skills (solo medían el disco), el recorrido de carpetas (reimplementación local), la compresión de memoria (función `compact` copiada en la prueba), la decisión allow/block (un `Set.has` local) y el parser de frontmatter copiado.
  - **Límite honesto:** la prueba de escalado detecta degradaciones de orden cuadrático o peor, no regresiones pequeñas; no mide la latencia de los modelos.
