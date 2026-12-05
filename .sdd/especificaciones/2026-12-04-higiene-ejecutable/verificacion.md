# Verificación: higiene ejecutable

> Estado: verificación sin aprobar. La spec sigue en borrador y el ADR-60 en propuesta.
> Equipo: Windows 11, Node 24.20.0, OpenSSH 10.5 (de Git Bash). Rama `trabajo/docs`.

| Criterio | Estado | Evidencia |
|---|---|---|
| CA-001-01 la orden y el árbol limpio | **Tiene prueba** | `tests/higiene-ejecutable.test.js`; `node scripts/estilo.mjs` sale con 0 |
| CA-001-02 arreglar acotado | **Tiene prueba** | misma suite |
| CA-001-03 configuración de editor | **Tiene prueba** | misma suite. No se comprobó con ningún editor |
| CA-001-04 sin dependencias, ADR en propuesta | **Tiene prueba** | misma suite |
| CA-002-01 sale con error bajo el umbral | **Tiene prueba** / **parcial** | misma suite sobre un caso mínimo. **No se ejecutó sobre la suite entera**: no hay cifra nueva de cobertura y el umbral sigue provisional. No probado en Node 20 ni 22 |
| CA-002-02 mismo umbral que el documento | **Tiene prueba** | misma suite |
| CA-003-01 paquete, sumas y manifiesto | **Tiene prueba** | misma suite |
| CA-003-02 detecta alteración | **Tiene prueba** | misma suite |
| CA-003-03 firma válida e inválida | **Tiene prueba** | misma suite, con claves de usar y tirar en una carpeta temporal; se salta donde no haya `ssh-keygen`. No probado con el `ssh-keygen` de Windows ni en Linux |
| CA-003-04 versiones coherentes | **Tiene prueba** | misma suite |

## Cambios en archivos existentes para dejar el árbol limpio

- `tests/integraciones-gitlab.test.js`: siete objetos repetían la clave `modo`. Se quitó la primera aparición, que nunca valía (manda la última): lo que se prueba no cambia.
- Salto final o marca de orden de bytes en `presets/templates/*/ir.json`, `tests/evals/casos-guardian.json` y `ui/src/{pipeline,tasks,verify}.js`.

## Lo que no se hizo

Linter completo y formateador de código (ADR-46, sin aceptar); trabajos nuevos en la integración continua (una prueba fija la lista de trabajos y el dueño no ha decidido); publicación, etiqueta firmada y procedencia.

## Cambio del 2026-12-03

El dueño aceptó el ADR-60 en conversación («recomendaciones», sobre el plan de cierre). La prueba de CA-001-04 exigía el estado «propuesta»; ahora exige «aceptada» junto con la línea que dice quién lo aceptó y cuándo. Lo demás del criterio no cambia.
