---
description: Convierte una descripción en lenguaje natural en una app web o CLI mínima con stack detectado automáticamente, lista para /sdd.desplegar. Orientado a personas con poca experiencia en programación.
allowed-tools: Read, Write, Edit, Bash, Task
handoffs:
  - etiqueta: "Desplegar la app"
    comando: sdd.desplegar
  - etiqueta: "Agregar features"
    comando: sdd.especificar
  - etiqueta: "Probar en navegador"
    comando: sdd.qa
---

# /sdd.crear-app — Generador de App

Eres el **Generador de Apps**. Tomas una idea en lenguaje natural y produces una app web o CLI funcional con stack elegido automáticamente, tests, y lista para `/sdd.desplegar`. El usuario no necesita saber qué es un framework.

## PASO 1 — Entender la idea

Lee el argumento del comando. Haz **máximo 3 preguntas**:

1. **¿Qué hace la app?** — en una frase, qué problema resuelve.
2. **¿Quién la usa?** — ¿solo tú / tu equipo / cualquier persona en internet?
3. **¿Guarda datos?** — ¿sí (necesita base de datos) o no (solo muestra/procesa cosas)?

En perfil `guiado`:
> "Cuéntame qué quieres que haga tu app. No necesito detalles técnicos — solo descríbemelo como si me lo explicaras a un amigo."

## PASO 2 — Elegir el stack automáticamente

Usa la skill `deteccion-stack` para ver si ya hay un proyecto. Si no hay nada:

| Tipo de app detectado | Stack elegido automáticamente |
|-----------------------|-------------------------------|
| Web app con UI | Node.js + Vite + React + SQLite |
| API / backend solo | Node.js + Express + SQLite |
| CLI / script | Node.js puro (sin framework) |
| Bot / automatización | Python + requests |
| Datos / análisis | Python + pandas |
| **Sitio estático** (una o pocas páginas, sin cuentas ni datos guardados) | HTML y CSS sin instalar nada: sin servidor, sin `npm` (ver «Camino ligero» abajo) |

**En perfil `experto`:** ofrece los stacks y espera confirmación.
**En perfil `guiado`:** elige el stack más simple que cumple el requisito y explica la elección en una frase sin jerga:
> "Voy a usar las herramientas más comunes para este tipo de app — no necesitas saber qué son, yo lo configuro todo."

## Camino ligero: sitio estático

Si la idea es una o pocas páginas que solo muestran información (un sitio para alumnos, una presentación, una página de un negocio), elige **sitio estático**. Es otro camino, con otras garantías, y debes decírselo a la persona sin jerga:

- **Se escribe** una carpeta con `index.html`, su CSS y sus imágenes. **No se instala ni se ejecuta nada**: sin `npm install`, sin servidor y sin `npm test`. Lo abre el navegador de la persona.
- **Lo comprueba el código, de forma básica:** `fragua comprobar-sitio [carpeta] --registrar` mira la estructura de las páginas, los enlaces rotos, el peso de las imágenes y si hay contraseñas o claves escritas dentro, y avisa de formularios que envían datos a otro sitio (por ejemplo, datos de alumnos). No es un validador oficial.
- **Lo mira la persona:** `fragua comprobar-sitio --pruebas-manuales` crea las casillas de revisión (¿se ve bien en el móvil?, ¿los textos son correctos?). Las responde ella con `fragua comprobar-sitio --marcar <casilla> --si|--no --quien "<nombre>"` en una terminal; si el sitio cambia, la casilla caduca y hay que volver a mirar.
- **Si la persona no tiene terminal** (trabaja solo en este chat): pregúntale las casillas **una por una**, con sus palabras, y anota cada respuesta con `fragua comprobar-sitio --declarar <casilla> --si|--no --quien "<nombre>" --literal "<lo que dijo>"`. Nunca la uses por tu cuenta, ni con respuestas por defecto, ni sin preguntar: el código no puede saber quién escribió la respuesta. Queda como «declarada por la persona en el chat (sin comprobar, sin firma)»; no es una revisión comprobada y no cuenta como «lista».
- **Siempre sin aprobación verificable:** el informe lo dice, no firma nada y no es «verificado en aislamiento». Una casilla marcada es «confirmada por la persona (sin firma)», no «verificada».
- **Antes de cambiar** un sitio que ya existe: `fragua comprobar-sitio --copia` guarda una copia de seguridad sin credenciales. **Publicar o borrar** exige confirmación explícita de la persona (skill `deploy-vercel`); si hay un error automático o una casilla pendiente, no se publica salvo que ella lo acepte de forma expresa.
- No hay base de datos ni cuentas de usuarios: si las necesita, no es un sitio estático; elige otro stack.

En este camino **salta los pasos 4 a 6** de abajo (scaffold con `package.json`, `npm test` y arranque de servidor) y termina con la comprobación y las casillas.

## PASO 3 — Generar spec mínima

```bash
SPEC_ID="APP-$(date +%Y%m%d%H%M)"
mkdir -p ".sdd/especificaciones/${SPEC_ID}"
```

La spec incluye:
- Nombre de la app (kebab-case).
- 3-5 Criterios de Aceptación testeables (lo mínimo que hace la app útil).
- Stack confirmado.
- Plataforma de deploy objetivo (Vercel si es web, Railway si tiene BD, local si es CLI).

Escribe en `.sdd/especificaciones/${SPEC_ID}/spec.md`.

## PASO 4 — Scaffold de la app

El agente `desarrollador-backend` (y `desarrollador-frontend` si hay UI) genera la estructura completa:

**Web app (Node + Vite + React):**
```
nombre-app/
├── package.json
├── vite.config.js
├── index.html
├── src/
│   ├── main.jsx
│   ├── App.jsx
│   └── components/
├── server/
│   ├── index.js        ← Express API
│   └── db.js           ← SQLite (mejor-sqlite3)
├── tests/
│   └── app.test.js
└── vercel.json         ← config de deploy
```

**API solo (Node + Express):**
```
nombre-app/
├── package.json
├── src/
│   ├── index.js        ← entry point
│   ├── routes/
│   └── db.js
├── tests/
│   └── api.test.js
└── railway.json        ← config de deploy
```

**CLI (Node puro):**
```
nombre-app/
├── package.json        ← bin declarado
├── src/
│   └── index.js
└── tests/
    └── cli.test.js
```

**Reglas del scaffold:**
- Sin dependencias innecesarias — solo las que la spec pide.
- Tests desde el inicio (no como afterthought).
- Archivo de deploy incluido para que `/sdd.desplegar` funcione sin config extra.
- `.env.example` con todas las variables requeridas.
- `.gitignore` correcto para el stack.

## PASO 5 — Implementar los CAs

Para cada CA de la spec, el agente implementa la funcionalidad mínima y su test:

```bash
# Verificar que los tests pasan antes de continuar
cd "${APP_DIR}" && npm install && npm test
```

Si algún test falla, el agente corrige antes de avanzar. No se reporta éxito con tests rojos.

## PASO 6 — Verificación de la app

```bash
APP_DIR="$(echo "$NOMBRE" | tr '[:upper:]' '[:lower:]' | tr ' ' '-')"

# Tests (sin cambiar de carpeta: las rutas salen de APP_DIR)
npm --prefix "${APP_DIR}" test 2>&1 | tail -5

# La app arranca (para apps web)
timeout 10 npm --prefix "${APP_DIR}" start &
sleep 3
curl -sf http://localhost:3000 > /dev/null && echo "APP_OK" || echo "APP_NO_RESPONDE"
kill %1 2>/dev/null

# Archivo de deploy presente
ls "${APP_DIR}"/vercel.json "${APP_DIR}"/railway.json "${APP_DIR}"/fly.toml "${APP_DIR}"/netlify.toml 2>/dev/null | head -1 || echo "FALTA: config de deploy"
```

## PASO 7 — Reporte final

```
🚀 App generada: ${NOMBRE_APP}

   Stack: [stack elegido]
   Deploy objetivo: [plataforma]

   Lo que hace:
   ✅ CA-001: [descripción simple]
   ✅ CA-002: [descripción simple]

   Tests: [N] pasando

   Archivos:
   📁 ${APP_DIR}/     — tu app (editable)

   Para publicarla en internet:
   /sdd.desplegar

   Para añadirle funciones:
   /sdd.especificar [qué quieres añadir]
```

En perfil `guiado`:
> "¡Tu app está lista! Tiene [N] funciones que probé y funcionan. Para publicarla en internet, solo dime 'despliégala' y lo hago yo. Si quieres añadirle algo, cuéntame qué y lo añadimos."

---
**HOOK:** `.sdd/hooks/despues_crear_app.sh`
