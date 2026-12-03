# ADR-41: Nivel de verificación `manual-local` sin aislamiento para sitios estáticos

> Estado: propuesta (pendiente de aceptación formal del dueño)  # propuesta | aceptada | obsoleta | reemplazada-por-ADR-XX
> Fecha: 2026-11-29
> Spec relacionada: 2026-11-29-camino-ligero-sitio-estatico
> Relacionada con: 2026-11-06-aislamiento-opcional (nivel `local`), ADR-28 (modos), spec 2026-11-27-nivel-de-garantia-en-evidencia (G0 a G3)
> Autor: Claude (pendiente de aceptación por el dueño)
> Evidencia: lectura de `core/stack-detector.js`, `core/runners/index.js`, `core/modos/garantia.js`, `core/verificar/resultado.js`, `core/verificar/registro.js`, `core/evidencia/cadena.js` y la constitución (Principios II, V, VIII y XI)

## Contexto

Tres simulaciones de personas sin formación técnica mostraron que el marco no sirve a quien solo quiere una página web sencilla: el ciclo verificado exige un entorno aislado y un conjunto de pruebas automáticas, y un sitio estático no tiene ninguna de las dos cosas. El detector lo clasifica como «desconocido» y el ciclo se detiene.

El Principio V de la constitución dice que el código producido por un modelo **debe ejecutarse** en un entorno aislado. Un sitio estático **no se ejecuta**: se lee. Lo único que lo ejecuta es el navegador de la persona cuando ella misma lo abre. Por eso hay una forma de comprobarlo que no contradice el Principio V, a condición de no presentarla como más de lo que es.

Hoy la escala de garantía (`G0` a `G3`, `core/modos/garantia.js`) mide pruebas ejecutadas por el motor y, para `G2`, un contenedor sin red verificado y un rojo→verde comprobado. Una comprobación que lee archivos no encaja en esa escala sin falsearla: no hay pruebas, ni contenedor, ni rojo→verde.

## Decisión

1. **Un nivel de verificación propio, `manual-local`**, para la comprobación de sitios estáticos. Significa: el código leyó los archivos del sitio sin ejecutar nada y aplicó reglas fijas (estructura básica, enlaces, peso, secretos); lo que solo una persona puede mirar queda en casillas atadas al contenido revisado. **Nunca es `aislado`** y nunca sube de nivel por la vía de la escala de pruebas.
2. **La comprobación no ejecuta nada del sitio**: no lanza procesos, no abre red, no llama a un modelo (gasto cero) y no levanta servidor. La orden es `fragua comprobar-sitio`.
3. **El informe queda fuera de la cadena de evidencia de las verificaciones aisladas.** Se guarda en una carpeta propia, `.sdd/sitio/`, con la huella de su contenido y la declaración «sin aprobación verificable». `--comprobar-evidencia` no lo cuenta. Encadenarlo algún día es una decisión aparte del dueño.
4. **Lo que miró una persona se registra aparte y atado al contenido.** Cada casilla guarda respuesta, quién, cuándo y la huella del contenido revisado, y **caduca** si el contenido cambia. Marcarla exige un terminal real (como `fragua aprobar`). El informe nunca llama «verificado» a una casilla manual.
5. **El veredicto automático lo da el código**, con falla cerrada: nada incompleto es éxito.
6. **El camino ligero no firma aprobaciones ni toca la constitución.** El Principio II (la aprobación es humana) sigue vigente: este camino declara «sin aprobación verificable» y no la simula.
7. **Avisos obligatorios:** los scripts propios del sitio se ejecutarán en el navegador de la persona sin aislamiento del marco; los scripts y formularios externos se señalan.

## Alternativas consideradas

- **A. No dar camino ligero y exigir el flujo técnico:** rechazada por el dueño en el plan (alcance: MVP técnico y camino ligero).
- **B. Servir el sitio en un contenedor y probarlo con un navegador automático:** rechazada para el MVP. Añade una dependencia pesada (navegador) y una imagen nueva; exige un ADR de dependencias propio. Puede ser una evolución.
- **C. Dar al sitio el nivel `local` de la spec de aislamiento opcional:** rechazada. Esa spec habla de ejecutar el ciclo en el equipo sin Docker; aquí no se ejecuta nada. Reutilizar el nombre induciría a creer que hubo pruebas.
- **D. Meter el informe en la escala `G0`–`G2`:** rechazada. Mentiría sobre lo que se hizo (no hubo pruebas ni contenedor).
- **E. Dejar que un agente marque las casillas manuales:** rechazada. «Revisado por la persona» dejaría de significar algo.
- **F. Encadenar el informe a la cadena de evidencia ya:** diferida. Mezclar tipos de informe obliga a tocar el verificador de la cadena; se decide aparte.

## Consecuencias

### Positivas
- Una persona sin formación técnica obtiene una comprobación honesta de su sitio, sin Docker ni clave.
- No se contradice el Principio V: no se ejecuta código generado.
- Lo que el código comprobó y lo que la persona confirmó nunca se mezclan.

### Negativas
- Un nivel más que explicar y que mantener, y una carpeta más en `.sdd/`.
- La comprobación básica de estructura no es un validador completo de estándares: puede dar `pasa` a una página con defectos que no mira.
- Las casillas manuales no están firmadas: quien tenga acceso de escritura al archivo puede editarlas; la huella las ata al contenido, no a la persona.

### Neutrales
- La escala `G0`–`G3` no cambia. `docs/GARANTIAS-Y-LIMITES.md` deberá documentar el nivel nuevo.

## Qué no está resuelto y se declara

- Que una persona real, sin formación técnica, entienda el informe y marque las casillas con criterio **[NV]** (requiere una prueba con personas).
- Los umbrales de peso de imagen y los topes de lectura son propuestas sin datos **[NV]**.
- Si el nivel debe aparecer en `fragua status` y en la interfaz **[NV]**.
- Cómo se combina con la política de aprobación del flujo técnico si la misma persona pasa del camino ligero al técnico.
