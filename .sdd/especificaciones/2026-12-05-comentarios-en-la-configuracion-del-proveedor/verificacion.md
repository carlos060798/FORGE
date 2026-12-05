# Verificación: un comentario en la configuración del proveedor no forma parte del valor

> Fecha: 2026-12-03. Equipo: Windows 11, Node 24.20. **Retrospectiva** (la especificación se escribió después del código, commits `24d8e73` y `97a07ad`) y **no es una revisión independiente**.

| Criterio | Estado | Con qué |
|---|---|---|
| CA-001-01 | Hecho | `tests/config-llm-comentarios.test.js` «el comentario de final de línea no forma parte del valor» |
| CA-001-02 | Hecho | `tests/config-llm-comentarios.test.js` «una almohadilla dentro de comillas o pegada al texto se conserva» |
| CA-001-03 | Hecho | `tests/config-llm-comentarios.test.js` «una clave cuyo valor es solo un comentario no se define» |
| CA-001-04 | Hecho | `tests/puesta-al-dia-revision.test.js`, bloque «H-07 — `llm:` con una sangría que no se lee se rechaza»: «1 espacio», «tabulación» y «estilo {}» («error claro en vez de ignorar la clave»), con «2 y 4 espacios: `cache: false` se respeta» como control |

## Sin hacer o sin comprobar

- Los casos del apartado 4 de la especificación, y un valor entre comillas vacías (el código lo define como texto vacío): sin prueba.
- Un comentario de `tests/perfil-esencial-medido.test.js` todavía dice que el lector deja el comentario pegado al valor; la prueba sigue valiendo, el texto quedó anticuado y no se tocó.
