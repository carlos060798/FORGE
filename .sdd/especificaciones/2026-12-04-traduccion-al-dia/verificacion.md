# Verificación: traducción de entrada

> Estado: verificación sin aprobar. La spec sigue en borrador.
> Equipo: Windows 11, Node 24.20.0. Rama `trabajo/docs`.

| Criterio | Estado | Evidencia |
|---|---|---|
| CA-001-01 misma estructura | **Tiene prueba** | `tests/traduccion-paridad.test.js` |
| CA-001-02 mismos documentos y órdenes | **Tiene prueba** | misma suite |
| CA-001-03 aviso de no revisada por una persona | **Tiene prueba** | misma suite; el aviso no se tocó |
| CA-001-04 proveedores completos | **Tiene prueba** | misma suite, en rojo antes (faltaba Gemini en los dos idiomas) |
| Que el sentido sea el mismo | **No verificado por una persona** | Comparada por un modelo el 2026-12-04; se retocaron dos frases del inglés |
