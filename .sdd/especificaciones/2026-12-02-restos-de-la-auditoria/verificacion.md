# Verificación: restos de la auditoría

> Estado: verificación sin aprobar. La spec sigue en borrador.
> Fecha: 2026-12-02. Equipo: Windows 11, Node 24, Git Bash.

| Criterio | Estado | Evidencia |
|---|---|---|
| CA-001-01 solo adaptadores del paquete | **Tiene prueba** | `tests/restos-de-la-auditoria.test.js`, en rojo antes |
| CA-002-01 guardián global desde un proyecto sin instalación local | **Tiene prueba** (la orden ejecutada con bash y `HOME` temporal). **No probado en una sesión de Claude Code** | misma suite |
| CA-002-02 corrección de una instalación global anterior | **Tiene prueba** | misma suite |
| CA-002-03 el diagnóstico reconoce la forma global | **Tiene prueba** (clasificación de la orden) | misma suite |
| CA-003-01 validación de la configuración | **Tiene prueba** | misma suite |
| CA-004-01 aviso de clave | **Tiene prueba** (texto) | misma suite y `tests/motor-proveedor-neutral.test.js` |
| CA-005-01 `AGENTS.md` | **Tiene prueba** | misma suite |

## Texto para CHANGELOG e INDICE

Aplicado en `CHANGELOG.md` y `.sdd/INDICE.md`.
