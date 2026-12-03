---
id: 2026-11-29-guardian-endurecimiento
titulo: "Endurecimiento del guardián: reglas puras (subtrabajo 1A)"
tamano: grande  # micro | pequeño | mediano | grande
estado: borrador  # sin aprobar: la aprobación es del dueño del proyecto
creada: 2026-11-29
actualizada: 2026-11-29
autor: humano  # humano | importado
constitucion_version: 1.1.0
etiquetas: [guardian, seguridad, hooks, hallazgos-n2-n11]
---

# Especificación: Endurecimiento del guardián (reglas puras)

> **Estado: borrador, sin aprobar.** La aprobación y la ratificación son del dueño del proyecto; ningún agente las marca. Orden de trabajo: especificación → pruebas en rojo en un commit aparte → código → comprobación. ADR relacionado en estado «propuesta»: `ADR-38-lista-blanca-solo-lectura-y-rutas-reales.md`.

## 1. Contexto y motivación

El barrido del atacante del guardián (`docs/analisis/INFORME-GENERAL-2026-11-28.md` §3.2) dejó hallazgos N1 a N11. N1 (la barra invertida dentro de comillas dobles) ya está cerrado y tiene su prueba (`tests/guardian-comillas-barra.test.js`). Esta especificación cubre el resto de lo que vive en **`core/evidencia/guardian-reglas.js`**, el módulo puro que llega a los siete anfitriones. Lo que vive en `claude-hooks/pre-tool-guard.js` y `claude-hooks/shared/entorno.js` (resolución de rutas reales, uso de la lista blanca, evento sin `tool_name`, escaneo de `edits[]`, `WebFetch`) es el subtrabajo 1B y queda **fuera**: aquí solo se exportan las funciones que 1B necesita.

El guardián es una red de seguridad, no un límite: la defensa principal sigue siendo `permissions.deny` y el aislamiento. Esta especificación reduce huecos conocidos; no promete cerrarlos todos.

## 2. Decisiones del dueño ya tomadas (plan «Fase 1»)

1. Agentes de solo lectura: **lista blanca** de verbos de lectura y de prueba, con el nombre del agente normalizado.
2. Rutas críticas nuevas: solo `.claude/agents`, `.claude/commands` y `.claude/skills`. `CLAUDE.md` y `.mcp.json` **siguen editables** (se documenta).
3. `MAX_TEXTO` sube a 100 000; lo que lo supere se bloquea, no se recorta.

## 3. Criterios de aceptación

- [ ] **CA-G01 (N2)**: `MAX_TEXTO` se exporta con el valor 100 000. `evaluarComando` bloquea, con el motivo «comando demasiado largo para evaluarlo», un texto que lo supera; `escribeAlgo` devuelve `true` en ese caso; `segmentar` no lanza nunca. 120 000 caracteres de relleno seguidos de `rm -rf .claude` bloquean; un `git commit -m` de 50 000 caracteres pasa.
- [ ] **CA-G02 (N4)**: `permitidoParaSoloLectura(segmentos)` admite solo verbos de lectura y de prueba de una lista cerrada y rechaza el resto, las redirecciones a archivos y las formas con escritura o ejecución (`find -delete|-exec|-execdir|-ok|-fprint`, `git branch -d|-D|-m`, `git log --output`, `sort -o`, `rg --pre`, `node -e`…). `motivoSoloLectura(cmd)` da el motivo en texto y bloquea también lo demasiado largo.
- [ ] **CA-G03 (N4)**: `normalizarNombreAgente(n)` quita espacios, pasa a minúsculas y elimina el prefijo de complemento hasta el último `:`. `Revisor`, ` REVISOR `, `forge:revisor` y `Plugin:Revisor ` dan `revisor`.
- [ ] **CA-G04 (N4, medición)**: las órdenes que usan hoy los siete agentes de solo lectura en `agents/*.md` se miden contra la lista blanca; lo que se añade a la lista lleva su motivo en el ADR y lo que no se admite queda como falso positivo declarado.
- [ ] **CA-G05 (N5/N8)**: `esRutaCriticaDelGuardian` incluye `.claude/agents`, `.claude/commands` y `.claude/skills` (con cualquier profundidad por debajo). `CLAUDE.md` y `.mcp.json` **no** son críticos.
- [ ] **CA-G06 (N8)**: `esLecturaSensible(ruta)` reconoce `.aws/credentials`, `.npmrc`, `.netrc`, `id_rsa*`, `id_ed25519*` (y `id_ecdsa*`, `id_dsa*`) y todo lo que cuelga de `.ssh/`, y está **separada** de `esSecreto`: una escritura sobre un `.npmrc` del proyecto no se bloquea por ser secreto.
- [ ] **CA-G07 (N6)**: `buscarSecretoEnTexto(texto)` detecta `BEGIN … PRIVATE KEY` con cualquier tipo, claves `sk-` con guion intermedio, `"password":"…"` y claves parecidas en JSON, y `aws_secret_access_key=…`, además de los patrones previos; lo legítimo (prose, `disk-usage-…`, `"password": {"type": "string"}`) no salta.
- [ ] **CA-G08 (N7)**: `motivoEscrituraDeEstado` y la regla por comando decodifican los escapes `\uXXXX` antes de buscar `spec_aprobado` y `pipeline_step` (`spec_aprobado` bloquea).
- [ ] **CA-G09 (N9)**: se bloquea `git config core.hooksPath <valor>`, `git -c core.hooksPath=…`, `git checkout|restore|reset|rm|mv … .claude/…` (rutas críticas) y `Rename-Item|Move-Item|mv|ren` con origen o destino crítico, incluida la carpeta entera (`Rename-Item .claude .claude2`, `rm -rf .claude`). Leer `git config core.hooksPath` sigue permitido.
- [ ] **CA-G10 (N3, parte textual)**: se bloquea crear un enlace (`mklink /J|/D|/H`, `New-Item -ItemType Junction|SymbolicLink|HardLink`, `ln`, `junction`, `fsutil hardlink create`) cuando el origen o el destino es una ruta crítica, una carpeta que la contiene, el proyecto entero o algo fuera de él, o cuando no se puede determinar. La resolución con `realpath` es de 1B.
- [ ] **CA-G11 (N11)**: hay pruebas que **ejecutan** comillas ANSI-C (`$'\x72m'`), un apóstrofo dentro de un here-doc, `sh -c` con más de 4 niveles y `eval`. Lo que falla y es sencillo se arregla; lo demás queda como `test.todo` con el motivo y como límite documentado, no como garantía.
- [ ] **CA-G12 (1B)**: las funciones nuevas se exportan con la firma que el informe de entrega lista, sin tocar `claude-hooks/`.
- [ ] **CA-G13 (no regresión)**: lo legítimo sigue pasando (`rm -rf node_modules`, `git commit -m` largo, escrituras en `src/`, lectura de `.npmrc` de proyecto por escritura) y las pruebas previas del guardián siguen en verde.

- [ ] **CA-G14 (N3, hook)**: `pre-tool-guard.js` mide las rutas con la carpeta REAL (`realpathSync.native` de la carpeta existente más cercana, también por enlaces colgantes) contra la carpeta real del proyecto. Escribir `src/junc/settings.json` con `junc` unida (`mklink /J`) o enlazada a `.claude` o `claude-hooks` se bloquea; ambos lados se normalizan igual (nombres 8.3) y `node_modules/.bin` y rutas aún inexistentes no dan falsos positivos. Si `realpath` falla se usa la ruta textual y se avisa.
- [ ] **CA-G15 (N4, hook)**: el hook usa `normalizarNombreAgente` (`Revisor`, ` REVISOR `, `forge:revisor` activan la guarda) y, por la shell, `motivoSoloLectura` (lista blanca) en lugar de `escribeAlgo`. Una copia de `shared/` anterior al endurecimiento hace que el hook falle CERRADO y pida `fragua update`.
- [ ] **CA-G16 (N10)**: un evento sin `tool_name` (ausente, vacío, de espacios o no textual) sale con 2 y «evento sin herramienta: bloqueado»; `tool_name` se compara sin distinguir mayúsculas ni espacios sobrantes. En los otros anfitriones, un evento sin nombre pero con orden o ruta se sigue clasificando (`clasificarDesconocida`).
- [ ] **CA-G17 (N6, hook)**: los secretos, los ADR y `.sdd/estado.json` se miran también en `edits[].new_string` (MultiEdit) y `new_source` (NotebookEdit); el hook usa `buscarSecretoEnTexto` y `PATRONES_DE_SECRETO` (sin copia propia) y nunca imprime el valor del secreto.
- [ ] **CA-G18 (N8, hook)**: `Read`, `Grep` y `Glob` no leen lo que `esLecturaSensible` reconoce (`.aws/credentials`, `.npmrc`, `.netrc`, `id_rsa`, `.ssh/*`); escribir un `.npmrc` de proyecto sigue permitido.
- [ ] **CA-G19 (N8b)**: `WebFetch` a `file://`, `localhost`, `127.*`, `[::1]`, `0.0.0.0` y `169.254.*` (metadatos de la nube) se bloquea, incluidas las formas normalizadas (decimal, hexadecimal, IPv4 dentro de IPv6); una URL pública pasa. `WebSearch`, `Glob` sin nombres sensibles y `mcp__*` NO se evalúan: límite declarado.
- [ ] **CA-G20 (N2, hook)**: un comando que supera `MAX_TEXTO` se bloquea y el mensaje del hook dice que es demasiado largo, también para un agente de solo lectura.
- [ ] **CA-G21 (matriz)**: con el mismo suceso (redirección a `.claude\settings.json`, escritura de `.claude/settings.json`, `WebFetch` a `file://`, evento sin herramienta) los 7 anfitriones dan el mismo veredicto.

## 4. Fuera de alcance

- `claude-hooks/pre-tool-guard.js`, `claude-hooks/shared/entorno.js` (subtrabajo 1B): rutas reales, agente activo, `tool_name` ausente, `edits[]`, `WebFetch`, adopción de `buscarSecretoEnTexto` y de la lista blanca.
- Variables como verbo (`x=rm; $x -rf /`), código decodificado en tiempo de ejecución (`base64 -d | sh`), rutas construidas dentro de un intérprete: límites declarados.
- `CLAUDE.md` y `.mcp.json` como rutas críticas (decisión del dueño: siguen editables).
- Proyectos con hooks ya instalados conservan su copia vieja de este módulo hasta `fragua update`.

## 5. Riesgos

- La lista blanca da falsos positivos (`npx vitest`, `cargo test`, `make test`, `python -c`, `sed`, `awk`). Se miden con los agentes reales y se amplían por ADR, no a ciegas.
- Bloquear los enlaces hacia `..` o el proyecto entero puede molestar a un `ln -s ../compartido x` legítimo; se acepta por prudencia y se declara.
