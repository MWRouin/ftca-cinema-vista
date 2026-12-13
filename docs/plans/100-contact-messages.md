# Plan: Store contact form messages

Status: active · Issue: #100 · Branch: `100-store-contact-form-messages-in-the-database-instead-of-opening-the-visitors-mail-app`

## Context

The contact form opens the visitor's mail app (`mailto:`), so visitors without one can't send anything and the club keeps no record. Messages go to a small TypeScript service that stores them in Postgres. The site stays a static export.

## Decisions

- **TypeScript service in this repo** (`server/`, an npm workspace): Hono on Node, Drizzle with postgres.js, bundled by esbuild into one file.
- **Shared rules:** `src/lib/contact-message.ts` holds the methods, limits, email and phone patterns and the message type. The form enforces them with native validation; the server builds its Zod schema from them, so Zod stays out of the page.
- **Database:** the app's user already exists (created outside this repo, with `CREATEDB`). The service only needs a connection string: like EF's `Database.Migrate()`, it creates its database on first start, then applies migrations. One table, `contact_messages`, no indexes until messages are queried.
- **Migrations, EF-style (Drizzle):** `drizzle-kit generate --name` writes SQL from the schema; on startup the service applies the missing ones (recorded in `drizzle.__drizzle_migrations`), then serves.
- **Reply contacts:** a message carries one to five contacts (`{ method, value }`); a method may repeat (two phones, two emails). They stay in the same table (a `jsonb` column), so there is still a single table.
- **Honeypot:** a field named `summary`, labelled "Brief summary of your message", hidden from people. Filled means spam: dropped, but answered as a success.
- **Docker-ready:** settings from environment variables, logs to stdout, no local state.

## Milestones

1. **Reply contacts on the form.** Done: method selector with icons, per-method checks, up to five contacts.
2. **Service.** Done: shared rules, `POST /messages`, `GET /health`, CORS, honeypot, rate limit, body size cap, Dockerfile.
3. **Database and migrations.** Done: `contact_messages` and the startup migration step.
4. **Form wiring:** post to the service with sending, success and error states in both locales, email fallback on failure.
