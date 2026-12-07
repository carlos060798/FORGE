# ADR-78: `aislado-so` con bubblewrap (Linux) y sandbox-exec (macOS); no soportado en Windows

> Estado: propuesta  # propuesta | aceptada | obsoleta | reemplazada-por-ADR-XX
> Fecha: 2026-12-05
> Spec relacionada: 2026-12-06-agnosticismo-y-contexto-medible (CA-007)
> Relacionada con: ADR-02 (aislamiento con Docker), ADR-47 (diseño de aislado-so, propuesta), constitución, principios V y XI
> Autor: Claude, a partir del plan aprobado por el dueño (fase 9); falta la aceptación del dueño

## Contexto

Sin Docker, el ciclo verificado solo podía detenerse o probar en el equipo sin aislamiento. ADR-47 diseñó un nivel intermedio con un paquete externo (`srt`), que exige instalar algo y no se pudo comprobar. Linux y macOS traen mecanismos propios sin dependencias de npm.

## Decisión

1. `sandbox.runtime: aislado-so`, autorizado por el usuario en `FRAGUA_RUNTIMES_PERMITIDOS` (como cualquier mecanismo distinto de `runc`), ejecuta las pruebas con:
   - **Linux:** `bwrap --unshare-all --die-with-parent --new-session --clearenv`, una raíz vacía con solo `/usr`, `/bin`, `/sbin`, `/lib*` y `/etc` de lectura, el prefijo de node y `node_modules` del proyecto de lectura, la copia de trabajo de escritura en `/trabajo` y `/tmp` en memoria. **No** se usa `--ro-bind / /`: dejaría leer la carpeta personal (claves, la clave HMAC del estado del usuario).
   - **macOS:** `sandbox-exec -p <perfil>` con red denegada, escritura denegada fuera de la copia y lectura denegada de la carpeta personal y del estado del usuario (salvo la copia, node y `node_modules`).
   - **Windows y otros:** no soportado; se dice y no se ejecuta nada (salida 4). No se simula.
2. Entorno vaciado: solo `PATH`, `HOME`, `TMPDIR`, `CI` y `LANG`.
3. Antes de la primera tanda, unas sondas dentro del mismo aislamiento comprueban que no hay red, que no se escribe fuera de la copia, que no se lee la carpeta personal y que dentro sí se escribe. Si una falla o no corre, no se ejecuta nada.
4. **La garantía no sube:** el ejecutor no registra imagen, así que su veredicto nunca cuenta como contenedor; `core/modos/garantia.js` sigue poniendo `aislado-so` por debajo de G2. Motivo: no hay límites de CPU, memoria ni procesos, comparte kernel y se pueden leer carpetas del sistema.
5. Sin `sandbox.runtime`, nada cambia: el contenedor de siempre.

## Consecuencias

- No se ha ejecutado en Linux ni en macOS (este equipo es Windows): las pruebas comprueban los argumentos con un ejecutor falso y la prueba real se salta con motivo. Lo prueba el dueño o la CI de Linux.
- En distribuciones que restringen los espacios de nombres de usuario sin privilegios (p. ej. Ubuntu 24.04 con AppArmor), `bwrap` puede no arrancar: las sondas lo convierten en un fallo de infraestructura, no en un pase.
- `sandbox-exec` está marcado como obsoleto por Apple.
- Los entornos de Python propios (`.venv`) no se montan: un proyecto que los necesite no correrá con este nivel.
- `core/ciclo/nodos.js` anota el nivel de la comprobación como `aislado` para todo ejecutor que no sea local: no distingue `aislado-so`. Cambio pendiente (otro módulo).
