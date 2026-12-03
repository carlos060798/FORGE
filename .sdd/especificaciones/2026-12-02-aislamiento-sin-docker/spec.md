---
id: 2026-12-02-aislamiento-sin-docker
titulo: "Aislamiento sin Docker: un nivel intermedio, declarado, elegido por el usuario y nunca por defecto"
tamano: grande  # micro | pequeño | mediano | grande
estado: borrador  # pendiente de aprobación del dueño; ningún agente la marca
creada: 2026-12-02
actualizada: 2026-12-02
autor: humano  # redactada por Claude a petición del dueño; la aprobación es del dueño
constitucion_version: 1.1.0
etiquetas: [sandbox, aislamiento, windows, agnosticismo, evidencia, fase-d]
---

# Especificación: Aislamiento sin Docker

> **Estado: borrador, sin aprobar.** Fase D del plan aprobado el 2026-12-01 (auditoría del 2026-12-01). Solo especificación, spike y propuesta de decisión: **no hay código** en esta entrega.
> Relacionada con: `2026-11-06-aislamiento-opcional` (define los niveles `aislado` y `local` y deja la decisión abierta), `2026-11-27-nivel-de-garantia-en-evidencia` (niveles G0 a G3), ADR-43 (Windows y español primero), ADR-47 (propuesta) y la constitución, principios IV y V.
> Evidencia del spike: [`spikes/srt.md`](spikes/srt.md). Marcas: **[V]** comprobado en esta máquina el 2026-12-02; **[D]** dicho por la documentación del paquete, no comprobado aquí; **[NV]** no verificado.

## 1. Contexto y motivación

`fragua run` y `fragua verificar` exigen Docker. Sin él salen con código 4 (`[V]` ya probado en la auditoría del 2026-12-01). La única salida es `--motor clasico`, que ejecuta las pruebas en el equipo sin ningún aislamiento. Entre esos dos extremos no hay nada, y Docker en Windows sin WSL es la barrera de entrada más citada.

El spike (`spikes/srt.md`) evaluó un mecanismo de aislamiento del propio sistema operativo, sin contenedor. Resultado: **viable como mecanismo opcional y declarado; no equivalente a un contenedor.** Lee todo el equipo salvo lo que se le deniega, comparte kernel, no ofrece límites de recursos `[D]`, es alfa en Windows `[D]` y su instalación en Windows modifica el equipo y requiere elevación `[V: se niega a ejecutar sin ella]`.

## 2. Objetivo

Que un usuario sin Docker pueda pedir, de forma explícita y registrada, un aislamiento de sistema operativo para el ciclo verificado, con un nivel de garantía **propio y menor que el de un contenedor**, visible en cada veredicto, en el informe y en `fragua doctor`. Que nunca se elija solo, nunca se presente como el aislamiento de contenedor y nunca sustituya en silencio a Docker.

## 3. Decisiones que se proponen (todas del dueño)

| Id | Propuesta | Alternativa |
|---|---|---|
| D1 | Un nivel de garantía **`aislado-so`**, distinto de `aislado` (contenedor) y de `local`. Nunca G2. Con las reglas actuales de la spec de nivel de garantía es **G1** con la marca `aislado-so` | Aceptarlo como G2: exige enmendar el principio V de la constitución («sin red y con límites de recursos») y la CA-002-03 de la spec de nivel. No se recomienda |
| D2 | La elección es `sandbox.runtime: <mecanismo>` en `sdd.config.yaml`, **y** el mecanismo debe estar en la lista del usuario `FRAGUA_RUNTIMES_PERMITIDOS`, como ya exigen los demás mecanismos distintos de `runc` (revisión H-05: el archivo del proyecto puede ser ajeno) | Solo el archivo del proyecto: un repositorio ajeno elegiría con qué se ejecuta su código |
| D3 | La instalación de lo que el mecanismo necesite en el sistema operativo **nunca la hace Fragua**: `fragua doctor` la explica y el usuario la ejecuta | Un asistente en `fragua init`: cambia el equipo con elevación; no se recomienda |
| D4 | Es dependencia **opcional, de carga perezosa, fuera del `package.json` de dependencias** (ADR-47), con comprobación explícita de la versión de Node que exige | Dependencia normal: rompe la promesa de pocas dependencias y sube el mínimo de Node |

## 4. Requisitos y criterios de aceptación

### Requisito 001: el nivel existe y se ve

- **CA-001-01** Todo veredicto y todo informe de evidencia del ciclo y de `fragua verificar` registra `aislamiento` con uno de `aislado` (contenedor), `aislado-so` o `local`, dentro de lo que firma la cadena de evidencia. Un valor distinto no pasa `--comprobar-evidencia`.
- **CA-001-02** `aislado-so` nunca produce G2: el cálculo del nivel de garantía lo trata como G1 con la marca. Prueba: ninguna combinación de entradas con `aislado-so` produce G2 ni G3.
- **CA-001-03** El informe legible y la salida de `fragua verificar` dicen en una línea el nivel y lo que **no** garantiza: «aislamiento de sistema operativo: el código puede leer el equipo fuera de la copia, comparte kernel y no tiene límites de recursos». En español y en inglés.
- **CA-001-04** `--exigir-aislamiento` de la puerta de CI (spec `2026-11-06-aislamiento-opcional`, CA-001-05) exige `aislado` (contenedor); un veredicto `aislado-so` no la satisface.

### Requisito 002: nunca se elige solo ni se degrada en silencio

- **CA-002-01** Sin Docker y sin `sandbox.runtime` configurado a un mecanismo de sistema operativo **y** autorizado en `FRAGUA_RUNTIMES_PERMITIDOS`, el comportamiento no cambia: salida 4 con el mensaje de hoy.
- **CA-002-02** Con Docker presente, `sandbox.runtime` configurado a un mecanismo de sistema operativo no cambia el contenedor: se sigue usando Docker y el nivel es `aislado`. Un mecanismo del sistema operativo solo se usa si el usuario lo pide **y** Docker no está disponible (D2). Nunca al revés.
- **CA-002-03** Si el mecanismo pedido no está instalado, no está autorizado, no cumple la versión de Node, o su comprobación previa falla, el ciclo no ejecuta nada, sale con 4 y dice qué falta. Nunca cae a `local` ni a `--motor clasico`.
- **CA-002-04** La comprobación previa **no se fía de la comprobación de dependencias del paquete por sí sola**: el spike mostró que con el backend alternativo de Windows informa un error que `initialize()` no tiene `[V]`. Se comprueba arrancando de verdad el aislamiento con una orden inofensiva.

### Requisito 003: lo que el aislamiento debe demostrar antes de contar

- **CA-003-01** Antes de ejecutar las pruebas del proyecto, el ciclo ejecuta con ese mismo aislamiento tres sondas y exige que las tres den el resultado esperado, o no ejecuta: (a) una conexión de red directa debe fallar; (b) escribir fuera de la copia de trabajo debe fallar; (c) escribir dentro debe funcionar. Una sonda que no se puede ejecutar cuenta como fallo, no como paso.
- **CA-003-02** Las pruebas se ejecutan sobre una **copia de trabajo** (como hoy con Docker: `staging`), no sobre el proyecto real, y el aislamiento solo concede escritura a esa copia.
- **CA-003-03** El código de salida de las pruebas decide el veredicto, igual que con Docker (principio VI). Ningún texto de la salida del aislamiento decide nada.
- **CA-003-04** El entorno que recibe el código de pruebas no contiene las credenciales de proveedores de modelos ni las variables sensibles del usuario. Prueba con una clave de relleno en el entorno del proceso padre: no aparece dentro.

### Requisito 004: diagnóstico honesto

- **CA-004-01** `fragua doctor` informa del mecanismo configurado, de si está autorizado, de si cumple los requisitos, de lo que garantiza y de lo que **no**; y de si requiere una instalación con elevación que el usuario no ha hecho, con el comando exacto, sin ejecutarlo.
- **CA-004-02** `fragua doctor` sin mecanismo configurado no menciona nada nuevo salvo una línea informativa («existe un aislamiento de sistema operativo opcional: docs/…»).

### Requisito 005: documentación

- **CA-005-01** Un documento de uso explica, para una persona no técnica, qué es el nivel `aislado-so`, qué cambia frente a Docker y cuándo conviene no usarlo (código de origen no fiable, máquina compartida), y que en Windows la instalación del mecanismo requiere elevación y cambia el equipo.
- **CA-005-02** `docs/GARANTIAS-Y-LIMITES.md` añade una fila por límite del mecanismo (lectura de todo el equipo, dominios amplios permitidos, tráfico de servicios del sistema, alfa en Windows, sin límites de recursos) con su prueba o marcada como no probada.

## 5. Diseño propuesto (para cuando se apruebe)

Sin código en esta entrega. Cabe tras la interfaz actual: `SandboxRunner.test(cwd)` devuelve el resultado normalizado (`exitCode`, `stdout`, `stderr`, `infraError`, `timedOut`, `durationMs`).

- `core/sandbox/srt-runner.js` (nuevo, mismo contrato que `SandboxRunner`): `test(cwd)` crea la copia de trabajo con `staging.js`, comprueba el mecanismo con las sondas de CA-003-01, ejecuta el comando de pruebas ya dividido por `comandoDePruebas` y devuelve el mismo resultado normalizado. Todo error del mecanismo es `infraError: true`.
- Carga perezosa con `import()` dentro de `test()`; la dependencia no aparece en `dependencies` (ADR-47). Comprobación explícita de `process.version` antes de importarla.
- `core/sandbox/politica.js`: `validarRuntime` y `runtimePermitido` ya gobiernan los mecanismos distintos de `runc` con la lista del lado del usuario; el nuevo valor entra en esa lista, no en una nueva.
- `core/ciclo/` elige el runner por `sandbox.runtime`: Docker si está; el del sistema operativo solo bajo D2 y CA-002-02; si no, salida 4.
- `core/evidencia/` y `core/modos/garantia.js`: el hecho `aislamiento: aislado-so` entra en el cálculo y en lo firmado; el cálculo lo limita a G1 (CA-001-02).
- `cli/comandos/doctor.js`: sección nueva junto a la de Docker (CA-004-01).

## 6. Riesgos

- **Falsa seguridad.** Un usuario ve «aislado» y cree que es un contenedor. Mitigación: nombre distinto, G1, frase obligatoria de lo que no garantiza (CA-001-03) y CI que sigue exigiendo contenedor (CA-001-04).
- **Código ajeno que elige su propio aislamiento.** Mitigación: D2 (lista del usuario) y CA-002-01.
- **Beta y alfa.** El paquete advierte que sus API y configuración pueden cambiar y que en Windows es alfa. Mitigación: versión fijada en la comprobación, sondas propias en cada ejecución (CA-003-01) en vez de fiarse del paquete.
- **El spike no midió la ejecución real** (ver `spikes/srt.md` §4). Hasta medirla, esta spec no puede afirmar que la red y la escritura queden bloqueadas en esta máquina. Es el primer paso del plan si el dueño aprueba.
- **Windows con varios usuarios.** El paquete documenta que otro usuario de la máquina puede leer, y en ciertos casos escribir, carpetas conservadas. Mitigación: documentarlo (CA-005-01) y no recomendarlo en equipos compartidos.

## 7. Fuera de alcance

Implementar el runner, instalar nada en el equipo, Linux y macOS (sin máquina para medirlos), límites de CPU y memoria, hacer que el aislamiento de sistema operativo sea el de por defecto, y cambiar el principio V de la constitución (solo el dueño, con versión de la constitución).

## 8. Preguntas abiertas para el dueño

1. ¿Se acepta un nivel `aislado-so` por debajo de `aislado`, o se prefiere seguir con Docker obligatorio y el motor clásico declarado? (D1)
2. Si se acepta: ¿se autoriza ejecutar la instalación elevada en esta máquina, para medir de verdad antes de implementar? Cambia el equipo: crea un usuario local, un grupo, filtros de red para todo el equipo y una clave de registro; y concede lectura de la carpeta de usuario al usuario aislado salvo que se pida `--skip-profile-grant`.
3. ¿Se acepta que en Windows el segundo mecanismo (el de Microsoft, sin instalación elevada, experimental) se estudie en paralelo, o solo el primero?
