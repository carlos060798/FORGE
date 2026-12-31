# Verificación: que se sepa antes de empezar lo que va a parar

Autoevaluación del 2026-12-29 en Windows 11. Sin revisión independiente y sin modelo. La especificación está sin aprobar.

| Criterio | Con prueba | Notas |
|---|---|---|
| CA-001-01 | Sí, `tests/beta4-cierre.test.js` | status, doctor (resumen y detalle) y aprobar spec ya aprobada. La salida tras firmar usa la misma función; no se probó tecleando el código |
| CA-001-02 | Sí | init, doctor y status. Sin manifiesto se mira el código hasta tres niveles |
| CA-001-03 | Sí | Además, `fragua comprobar` y `fragua verificar` reales con Docker en un proyecto con `pyproject.toml` sin dependencias |
| CA-001-04 | Sí | La comprobación admite también los nombres que ya escribían la skill y el agente |
| CA-001-05 | Sí | El paquete no está publicado |
| CA-001-06 | Parcial | La prueba mira que las órdenes existen y los enlaces; que cada ejemplo completo funcione no tiene prueba. No se siguieron los recorridos con un asistente ni se ejecutó el ejemplo del gestor de incidencias entero |

No se hizo: pasada completa de la suite, Linux, ni verificar lenguajes nuevos.

## 2026-12-29: revisión del marco y limpieza de la documentación

- Corregido con prueba (`tests/beta4-revision.test.js`): guardián (texto capturado y ejecutado), rojo acotado, criterios que remiten a un grupo, lenguaje con archivos auxiliares, Codex como agente, consejo ante `git push --force`, motivo de pausa y pantalla marcada.
- Retirados: la guía «desde cero», el recorrido de la API REST, `examples.md`, la redirección de la guía 5.0 y tres planes archivados; referencias y pruebas ajustadas (el tope de páginas baja de 81 a 71).
- Pruebas de documentación: 3666, con un fallo (I1, cinco commits anteriores sin firma). No se ha repetido la suite completa.
- Sin corregir: lista en `docs/PROBLEMAS-CONOCIDOS.md`.
