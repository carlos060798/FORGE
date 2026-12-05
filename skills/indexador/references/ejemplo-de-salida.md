# Ejemplo de salida del indexador

Detalle de la skill `indexador`: [volver a SKILL.md](../SKILL.md).

Tres archivos `.sdd/mapa/`:

```markdown
# estructura.md
src/
├── auth/
│   ├── login.service.ts        — Servicio: autenticación local+JWT
│   ├── magic-link.service.ts   — Servicio: magic links por email
│   └── ...
├── users/
│   └── ...
└── shared/
    └── logger.ts               — Utilidad: logger con contexto

# simbolos.md
## src/auth/login.service.ts
- autenticarUsuario(email, password): Promise<Session>
- cerrarSesion(sessionId): Promise<void>
- type AuthResult = { session, user }

## src/users/user.service.ts
- crearUsuario(datos): Promise<User>
- obtenerPorId(id): Promise<User>
- ...

# dependencias.md
auth/login.service.ts
  ↳ depende: users/user.repo.ts, shared/logger.ts, auth/session.repo.ts
  ↳ usado por: auth/auth.controller.ts
  ↳ importado por: [1 archivo]

users/user.service.ts
  ↳ depende: users/user.repo.ts, shared/logger.ts
  ↳ usado por: users/user.controller.ts, auth/login.service.ts
  ↳ importado por: [2 archivos]

Acoplamientos:
  shared/logger.ts    → 47 usos (alto, esperado)
  errors.ts           → 23 usos (medio)
  
Ciclos detectados: NINGUNO ✅
```
