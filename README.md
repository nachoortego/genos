# Boilerplate

Template de LambdaWorks: monorepo con Next.js, NestJS, PostgreSQL y Firebase Auth, listo para deployarse en el VPS a través del Hub.

Las convenciones, comandos y reglas del repo están en [AGENTS.md](AGENTS.md) (lo leen también los agentes).

## Stack

- **Frontend**: Next.js 16 (standalone) + Tailwind CSS v4 + shadcn/ui (base Radix)
- **Backend**: NestJS 11 + Prisma 6 + Swagger
- **Base de datos**: PostgreSQL 16
- **Auth**: Firebase (email y contraseña) en los ambientes del VPS; login demo con JWT en dev local
- **Package manager**: pnpm (workspaces)
- **Calidad**: Oxlint + Oxfmt, Lefthook, tests con `node:test`

## Arranque rápido

```bash
cp .env.example .env
pnpm install
pnpm dev
```

- Web: `http://localhost:3000` (usuarios demo: `admin@admin.com / admin123`, `user@user.com / user123`)
- API: `http://localhost:3001` · Swagger: `http://localhost:3001/api/docs` · Health: `http://localhost:3001/health`

Los puertos se configuran con `PUERTO_FRONTEND`, `PUERTO_BACKEND` y `PUERTO_POSTGRES` en `.env`, y se publican sólo en `127.0.0.1`.

## Deploy (Lambda Hub)

1. Un admin registra el proyecto en el Hub con la URL SSH del repo (`git@github.com:Lambda-Works/<repo>.git`) y configura las env vars del ambiente (ver `.env.example`).
2. Push a `main` → production (crea un tag semver por Conventional Commits). Push a `develop` → development.

`.github/workflows/deploy.yml` **construye las imágenes en GitHub Actions** (buildx + caché de GitHub), las publica en GHCR (`ghcr.io/<org>/<repo>/{api,web}:sha-<commit>`) y llama al Hub con un token OIDC pasándole las referencias. El VPS sólo hace `docker pull` + `up -d`: no buildea. **No hay secretos en el repo**: GHCR se autentica con el `GITHUB_TOKEN` del workflow y el Hub identifica el repo y la rama con el token OIDC. Si el deploy falla, el Hub vuelve solo a la release anterior (con las imágenes de esa release).

Antes del primer deploy, una sola vez:

- **Variable del repo** `WEB_BUILD_ARGS_PROD` (y `WEB_BUILD_ARGS_DEV` si hay `develop`), en Settings → Secrets and variables → Actions → Variables: las `NEXT_PUBLIC_*` del web, una por línea (`NEXT_PUBLIC_API_URL=https://...`). Next las inlinea en el JS del navegador, así que son públicas; `NEXT_PUBLIC_API_URL` es obligatoria. Antes salían del `.env` del VPS; ahora, como la imagen se arma en GitHub, tienen que estar acá. Cambiarlas requiere redeploy.
- **Login de GHCR en el VPS**: los paquetes nacen privados y el VPS necesita una credencial de sólo lectura. Es un paso único que hace alguien con acceso al servidor (Hub: `deploy_guide/RUNBOOK-INFRA.md`, §17).
- **Retención**: el workflow deja las últimas 5 versiones de cada imagen (`IMAGE_KEEP_VERSIONS`, variable opcional) para quedarse dentro del plan gratis de GitHub Packages.

En `docker-compose.prod.yml` las imágenes de `api` y `web` son `${HUB_IMAGE_API:-<proyecto>-api}` y `${HUB_IMAGE_WEB:-<proyecto>-web}`: el Hub exporta las variables cuando deploya imágenes prearmadas; sin ellas (local, CI, o un repo que prefiera buildear en el VPS) Compose buildea con el nombre de siempre. `docker compose -f docker-compose.prod.yml build` sigue funcionando en tu máquina.

## Auth

Todos los endpoints están protegidos por un `AuthGuard` global; `@Public()` abre uno.

- **Con Firebase** (obligatorio en el VPS: sin credenciales la API no arranca): el web hace login con email y contraseña en Firebase (alta con verificación de email y recuperar contraseña incluidos) y manda el ID token como Bearer. La API lo verifica y busca el usuario en la tabla `users`, que se crea en el primer login. **El rol sale de la base**, nunca de los custom claims de Firebase. `ADMIN_EMAILS` define quién nace admin.
- **Sin Firebase** (dev local): `POST /auth/login` contra los usuarios del seed, que emite un JWT firmado con `JWT_SECRET`.

Detalle, variables por ambiente y cómo probar con el emulador de Auth: [AGENTS.md](AGENTS.md#auth).

## Endpoints

| Método | Path           | Auth   | Descripción                                                           |
| ------ | -------------- | ------ | --------------------------------------------------------------------- |
| `POST` | `/auth/login`  | No     | Login demo; devuelve un JWT. Desactivado con Firebase configurado     |
| `GET`  | `/health`      | No     | Readiness (proceso vivo + Postgres responde)                          |
| `GET`  | `/health/live` | No     | Liveness (proceso vivo; no toca dependencias externas)                |
| `GET`  | `/me`          | Bearer | Usuario actual (`id`, `email`, `name`, `role`), con el rol de la base |
| `GET`  | `/api/docs`    | No     | Swagger UI (fuera de producción)                                      |

El web expone `GET /health` para el healthcheck de su contenedor.

## Estructura

```
├── AGENTS.md / CLAUDE.md       # Instrucciones para agentes
├── docker-compose.prod.yml     # Producción (lo que ejecuta el Hub)
├── docker-compose.yml          # Desarrollo (hot reload)
├── .env.example
├── .github/workflows/
│   ├── ci.yml                  # Formato, lint, tipos, tests, builds
│   └── deploy.yml              # Deploy al Hub por OIDC
├── packages/types/             # Tipos compartidos api/web (sin build step)
├── apps/api/                   # NestJS
│   ├── Dockerfile.prod / Dockerfile.dev
│   ├── prisma.config.ts
│   ├── prisma/                 # schema, migraciones y seed de dev
│   └── src/
│       ├── health.controller.ts
│       └── modules/auth/       # guard, Firebase, usuarios
└── apps/web/                   # Next.js
    ├── Dockerfile.prod / Dockerfile.dev
    ├── components/ui/          # shadcn/ui: código propio, no una dependencia
    ├── lib/                    # api, auth-context, firebase
    └── app/                    # page.tsx (login), health/route.ts
```

Cómo funciona Nest + Bearer + Swagger, y por qué oRPC no es el default: [docs/nest-swagger-orpc.md](docs/nest-swagger-orpc.md).

## Decisiones ya resueltas en este template

| Decisión                                                                 | Dónde                                       | Por qué                                                                                                                                               |
| ------------------------------------------------------------------------ | ------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `app.enableShutdownHooks()`                                              | `apps/api/src/main.ts`                      | Sin esto, `SIGTERM` (lo que manda Docker en cada deploy) no dispara `onModuleDestroy`: Prisma no desconecta prolijo y los requests en curso se cortan |
| `/health` (readiness) vs `/health/live` (liveness)                       | `apps/api/src/health.controller.ts`         | Separa "el proceso está vivo" de "puede hablar con Postgres". El healthcheck de Docker usa `/health`                                                  |
| `/health` propio en el web                                               | `apps/web/app/health/route.ts`              | Si la home redirige o pide sesión, un healthcheck contra `/` deja el contenedor "unhealthy"                                                           |
| Migraciones en un servicio `migrate` que reusa la imagen de `api`        | `docker-compose.prod.yml`                   | `prisma migrate deploy` corre una vez por release, no en cada réplica de `api`, y no se buildea una segunda imagen                                    |
| `connection_limit` en `DATABASE_URL` (`DB_CONNECTION_LIMIT`, default 10) | `.env.example`, ambos compose               | Sin tope, cada réplica abre un pool sin límite y es fácil agotar `max_connections` de Postgres                                                        |
| Store de pnpm en un cache mount de BuildKit (`id=pnpm-store`)            | Dockerfiles                                 | El VPS no vuelve a bajar paquetes que ya tiene (de este u otro proyecto) y el store no queda dentro de las imágenes                                   |
| Dependencias de prod de la API en una etapa aparte                       | `apps/api/Dockerfile.prod`                  | Un cambio de código no reinstala dependencias, y la imagen no lleva devDependencies                                                                   |
| Puertos publicados en `127.0.0.1`                                        | ambos compose                               | Publicado en todas las interfaces, Docker abre el puerto a internet salteándose el firewall del VPS                                                   |
| Roles en la base, no en custom claims                                    | `apps/api/src/modules/auth/auth.service.ts` | En dev el pool de Firebase es compartido entre proyectos                                                                                              |
| `packages/types` (`AuthUser`)                                            | `packages/types/`                           | El tipo del usuario autenticado no se duplica a mano entre API y web                                                                                  |
| Tailwind CSS v4 + shadcn/ui (`--base radix`)                             | `apps/web`                                  | Sistema de diseño con tokens. Radix (no `base-ui`) por compatibilidad con tooling de AI que asume Radix                                               |

**No se suma ninguna librería construida sobre shadcn** (Origin UI / `coss.com/ui`, Kibo UI, Magic UI, Aceternity UI, Shadcnblocks) al template: cada una asume una forma de producto que no todos los proyectos necesitan. Si un proyecto la necesita, se instala después con el CLI de shadcn sin tocar la base.

Fuera de alcance por ahora (nada en el template lo necesita todavía): Redis, colas/BullMQ, `RolesGuard`, logging estructurado.
