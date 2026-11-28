# AGENTS.md

Instrucciones para agentes (Claude Code, Cursor, etc.) que trabajan en este repo o en un proyecto creado a partir de él. `CLAUDE.md` apunta acá.

> **Proyecto en curso: selección de genotipo de soja (v0).** Si te lanzaron para implementarlo, empezá por `docs/INSTRUCCIONES-SESION-V0.md`.

## Antes de empezar

1. Llamá a `get_context` del MCP `hub-context` con el remoto del repo (`git remote get-url origin`). Devuelve las decisiones vigentes de LambdaWorks, las memorias del proyecto y el índice de skills. Si no matchea ningún proyecto (por ejemplo, en el repo del template), pedí el contexto de empresa con `repoUrl: "git@github.com:Lambda-Works/Hub.git"` y avisale al humano.
2. Las decisiones de `get_context` le ganan a este archivo si se contradicen: avisá la contradicción.
3. Para deployar o diagnosticar un deploy, bajá la skill `hub-deploy` con `get_skill`.

## Qué es

Template con el que LambdaWorks arranca cada proyecto. Monorepo pnpm, sin Turborepo:

- `apps/api`: NestJS 11 + Prisma 6 + Postgres 16. Swagger en `/api/docs` (sólo fuera de producción).
- `apps/web`: Next.js 16 (`output: "standalone"`) + Tailwind v4 + shadcn/ui (base Radix).
- `packages/types`: tipos compartidos entre api y web (`AuthUser`, `AuthErrorCode`). Sólo tipos: la API compilada no puede importar valores de acá en runtime.
- `docker-compose.yml` (dev, hot reload) y `docker-compose.prod.yml` (lo único que ejecuta el Hub en el VPS).

## Comandos

```bash
cp .env.example .env
pnpm install
pnpm dev          # docker compose up --build: postgres + api + web con hot reload
```

- Web `http://localhost:3000`, API `http://localhost:3001`, Swagger `http://localhost:3001/api/docs`. Los puertos salen de `PUERTO_*` en `.env`.
- Al levantar, la API de dev corre `prisma migrate deploy` y el seed (usuarios demo).

| Qué                                             | Comando                                                                               |
| ----------------------------------------------- | ------------------------------------------------------------------------------------- |
| Tests (`node:test` + tsx, archivos `*.spec.ts`) | `pnpm test`                                                                           |
| Formato / lint / tipos                          | `pnpm fmt:check` · `pnpm lint` · `pnpm typecheck` (`pnpm fmt` corrige)                |
| Build de las apps                               | `NEXT_PUBLIC_API_URL=http://localhost:3001 pnpm build:apps`                           |
| Build de las imágenes de prod                   | `pnpm build`                                                                          |
| Prod en local                                   | `docker compose -f docker-compose.prod.yml up --build` (necesita Firebase, ver abajo) |
| Migración nueva                                 | `docker compose exec api pnpm exec prisma migrate dev --name <nombre>`                |
| Seed (dev)                                      | `docker compose exec api pnpm exec prisma db seed`                                    |
| Prisma Studio                                   | `docker compose exec api pnpm exec prisma studio`                                     |

Lefthook corre formato y lint en cada commit y typecheck en cada push. El CI (`.github/workflows/ci.yml`) corre formato, lint, typecheck, tests, build de las apps y build de las imágenes de Docker en cada PR y en cada push a `main` y `develop`.

`apps/api/prisma.config.ts` hace que el CLI de Prisma no lea `.env`: dentro de los contenedores `DATABASE_URL` ya viene del compose; desde el host, exportala antes.

## Reglas

1. **Los roles viven en la base** (`users.role`, string, default `"user"`), nunca en custom claims de Firebase: en dev el pool de usuarios de Firebase es compartido entre proyectos. La API ignora los claims. `ADMIN_EMAILS` sólo define el rol al crear un usuario en su primer login; después se cambia en la base.
2. **Nada de librerías de UI extra en el template.** Tailwind + shadcn/ui y nada construido encima (coss.com/ui / Origin UI, Kibo UI, Magic UI, Aceternity UI, Shadcnblocks): cada proyecto las suma si el producto las necesita. Componentes nuevos: `pnpm dlx shadcn@latest add <componente>` desde `apps/web`.
3. **Postgres no se publica en producción**: `docker-compose.prod.yml` no le pone `ports`. Para entrar a una base del VPS, túnel SSH (`ssh -L 5433:127.0.0.1:<PUERTO_POSTGRES> lambdaworks@72.61.50.55`). `api` y `web` se publican sólo en `127.0.0.1`: el nginx de Hestia entra por ahí.
4. **El deploy es por el Hub.** Push a `main` (production) o `develop` (development) dispara `.github/workflows/deploy.yml`, que se identifica ante el Hub con un token OIDC de GitHub: no hay secretos en el repo. Las imágenes de `api` y `web` se **construyen en GitHub Actions** (job `images`: buildx, caché de GitHub, push a `ghcr.io/<org>/<repo>/<servicio>:sha-<commit>` con el `GITHUB_TOKEN`) y el workflow le pasa las referencias al Hub (`images` en el body del deploy); el VPS sólo las baja y levanta. Las `NEXT_PUBLIC_*` del web se buildean con la variable del repo `WEB_BUILD_ARGS_PROD`/`WEB_BUILD_ARGS_DEV` (públicas, una `CLAVE=valor` por línea). Nunca se deploya a mano en el VPS. Env vars, dominios y puertos se manejan desde el Hub (skill `hub-deploy`).
5. **Lo que el Hub exige del compose de prod** (no romperlo): puertos del host como `"127.0.0.1:${PUERTO_X:-default}:<interno>"`; `env_file: .env`; sin `container_name` ni `network_mode: host`; las `NEXT_PUBLIC_*` como build args (Next las inlinea al buildear); healthchecks en todos los servicios; `DATABASE_URL` con host `postgres`.
6. **Migraciones en el servicio `migrate`**, una vez por release y con la misma imagen que `api`: la misma variable y el mismo default (`${HUB_IMAGE_API:-<proyecto>-api}`; `HUB_IMAGE_API` la exporta el Hub con la imagen de GHCR del deploy, y `<proyecto>-api` es el nombre por defecto de Compose y el que el Hub guarda por release en el modo build en el VPS). No las corras en el entrypoint de la API, ni cambies `image:` de `api`/`migrate`/`web` a un nombre fijo: el Hub las reemplaza por esas variables para el rollback.
7. **Dockerfiles: el store de pnpm va en el cache mount `id=pnpm-store`.** Es el mismo id en todos los Dockerfiles y en todos los proyectos que salen del template, así el VPS no baja dos veces el mismo paquete. No lo cambies ni copies el store dentro de una imagen. Un build a la vez y con espacio libre mínimo: lo controla el Hub.
8. **Todo endpoint nace cerrado**: `AuthGuard` es global; `@Public()` para abrir uno. `/health` (readiness, chequea Postgres) y `/health/live` (liveness) son públicos. El web tiene su propio `/health` para el healthcheck del contenedor.
9. **Seed sólo para dev.** `apps/api/prisma/seed.ts` es idempotente y no corre con `NODE_ENV=production` (los dos ambientes del VPS corren así).
10. Toda vista con datos remotos implementa loading, empty y error.
11. Commits en español con Conventional Commits (`feat(auth): …`, `fix(docker): …`): en `main` el prefijo define el bump del tag de versión.

## Auth

Dos modos, según haya Firebase configurado:

|          | Firebase (VPS, obligatorio)                                                                              | Demo (dev local sin Firebase)                                         |
| -------- | -------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| Web      | Email y contraseña con el SDK de Firebase: ingreso, alta con verificación de email, recuperar contraseña | Formulario contra `POST /auth/login`                                  |
| Token    | ID token de Firebase, no se guarda: el SDK persiste la sesión y `getToken()` lo renueva                  | JWT de la API en `localStorage`                                       |
| API      | `verifyIdToken` y busca el usuario en `users`                                                            | Verifica el JWT y busca el usuario por id                             |
| Usuarios | Se crean en el primer login                                                                              | Los del seed: `admin@admin.com / admin123`, `user@user.com / user123` |

Primer login con Firebase (`AuthService.resolveFirebaseUser`): busca por `firebase_uid`; si no está, exige email verificado y busca por email (vincula una fila creada antes, por ejemplo por un admin, y conserva su rol); si tampoco está, lo crea con rol `user` (o `admin` si el email está en `ADMIN_EMAILS`). Si el email ya está vinculado a otro uid, responde 403 `EMAIL_LINKED_TO_OTHER_ACCOUNT`: un admin tiene que vaciar `users.firebase_uid`.

Para pedir datos a la API desde el web: `const token = await getToken()` de `useAuth()` y `apiFetch(path, { token })`. Pedí el token en cada request; no lo guardes.

### Firebase en cada ambiente

- **Dev y prototipos**: Firebase compartido de LambdaWorks. **Producción**: el Firebase del cliente. En los dos, el proveedor "Correo electrónico/contraseña" tiene que estar habilitado en Authentication.
- **VPS**: service account en `shared/firebase-credentials.json` del ambiente (el compose la monta en la API) y las `NEXT_PUBLIC_FIREBASE_*` en el `.env` del Hub. Cambiar las `NEXT_PUBLIC_*` requiere redeploy.
- **Local con Firebase real**: JSON en `firebase-credentials.json` en la raíz (ignorado por git y por Docker) y las `NEXT_PUBLIC_FIREBASE_*` en `.env`. En `docker-compose.yml` sumá `GOOGLE_APPLICATION_CREDENTIALS=/app/firebase-credentials.json`; en `docker-compose.prod.yml`, `FIREBASE_CREDENTIALS_FILE=./firebase-credentials.json`. Ojo: con el Firebase compartido, las cuentas que crees quedan en el pool de todos los proyectos.
- **Local con el emulador de Auth** (recomendado para probar altas sin tocar el pool compartido): `npx firebase-tools emulators:start --only auth --project <project_id>` y en `.env` `FIREBASE_AUTH_EMULATOR_HOST=host.docker.internal:9099` (API) y `NEXT_PUBLIC_FIREBASE_AUTH_EMULATOR_HOST=localhost:9099` (web), con las demás variables de Firebase como arriba. Los links de verificación aparecen en `http://localhost:9099/emulator/v1/projects/<project_id>/oobCodes`.

## Variables de entorno

Todas están documentadas en `.env.example`. Las que no tienen default razonable y el Hub tiene que tener en el `.env` del ambiente: `POSTGRES_*`, `JWT_SECRET`, `CORS_ORIGIN`, `NEXT_PUBLIC_API_URL`, `NEXT_PUBLIC_FIREBASE_*`, y `ADMIN_EMAILS` si se quiere un admin desde el primer día. Los `PUERTO_*` los asigna el Hub.

## Dependencias

Dependabot (`.github/dependabot.yml`) abre PRs mensuales agrupados: uno por NestJS, Next/React, Prisma y Firebase, y otro con el resto de los minor y patch. Los minor y patch se mergean si el CI pasa; los major llegan como PRs individuales y se revisan antes de mergear. Docker y GitHub Actions también se actualizan una vez por mes. En un proyecto con `develop`, cambiá `target-branch` a `develop`.

## Ramas

El template sólo tiene `main`. En un proyecto nuevo creá `develop` desde `main` (`git switch -c develop && git push -u origin develop`) si va a tener ambiente de desarrollo; el workflow de deploy ya escucha las dos.
