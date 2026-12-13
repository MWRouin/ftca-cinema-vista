# server (contact messages API)

A TypeScript service (Hono on Node, Drizzle, Postgres) that stores the contact form's messages; the site itself stays static. Plan: [docs/plans/100-contact-messages.md](../docs/plans/100-contact-messages.md).

## Boundaries

- An npm workspace of this repo (`"workspaces": ["server"]` in the root `package.json`, one lockfile). Run its scripts with `-w server` from the root.
- From the site it imports only `src/lib/contact-message.ts` (the message rules) and `src/i18n/config.ts` (locales), by relative path. Keep both free of dependencies and `@/` aliases: the Docker build copies just these two files. Nothing in `src/` imports `server/`.
- Zod stays here. The form enforces the same rules natively (`maxLength`, `type="email"`, `pattern`), so the page ships no Zod.
- Side effects: migrations on startup, one `INSERT` per message.

## Conventions

- Schema changes: edit `src/db/schema.ts`, then `npm run db:generate -w server -- <name>` writes `drizzle/NNNN_<name>.sql`. The service applies pending migrations on startup and records them in `drizzle.__drizzle_migrations` (EF's `Database.Migrate()`). Commit the SQL with `drizzle/meta/`; never edit a migration that has run somewhere.
- Settings come only from the environment (`.env.example`); logs go to stdout.
- Responses: `204` stored (also when the honeypot is filled, on purpose), `400 { error: 'invalid', issues }`, `413`, `429` with `Retry-After`, `503` when the database is down. Error bodies are codes, not text: the form translates them.

## Traps

- Only the database user exists beforehand. If the database in `DATABASE_URL` is missing, the service creates it on startup (through the `postgres` maintenance database, so the user needs `CREATEDB` that first time) and owns it; Drizzle then keeps its history in a `drizzle` schema there. A database created by someone else must be owned by the user.
- If migrations fail the process exits 1 (Docker restarts it): it never serves against an old schema. Run one instance only: concurrent starts would race on migrations, and the rate limit lives in memory.
- `TRUST_PROXY=true` takes the client IP from the last `X-Forwarded-For` entry. Safe only while the port is reachable solely through the reverse proxy.
- CORS is registered before the route so that 413 and 429 refusals carry CORS headers; without them the browser reports a network error instead of the status. It also exposes `Retry-After`: browsers hide that header from cross-origin pages otherwise, and the form reads it to say when to retry.
- The migrations folder is resolved from the entry file (`src/index.ts` from source, `dist/server.mjs` in the image): keep both at the same depth. The bundle is `.mjs` because the image has no `package.json`.
- The Docker build context is the repo root (`docker build -f server/Dockerfile -t ftca-hlif-api .`); `server/Dockerfile.dockerignore` lists the only files it may use.
- The runtime image is distroless (`gcr.io/distroless/cc-debian13:nonroot`: glibc and libstdc++, no shell, no package manager) plus the official Node binary from the build stage, stripped of debug symbols. That binary only needs glibc 2.28, so the two stages don't have to share a Debian release. With no shell, `docker exec … sh` fails and the health check runs `node -e fetch(…)`; to look inside, attach a debug container (`docker run --rm -it --network container:<name> busybox`). It writes nothing to disk, so it runs with `--read-only`.

## Verify

- `npm run typecheck -w server` (CI runs it too) and `npm run build -w server`.
- End to end: a throwaway Postgres (`docker run -d -e POSTGRES_PASSWORD=x -p 127.0.0.1:5544:5432 postgres:17-alpine`) with a non-superuser role owning a database, `server/.env` pointing at it, `npm run dev -w server`. Then curl `GET /health` and `POST /messages` (valid, invalid, honeypot, over the rate limit, preflight from an allowed and a foreign `Origin`) and look at `contact_messages`.
- Image: build it, run it with `DATABASE_URL` and `--read-only`, check it turns healthy and that `docker stop` exits 0.
