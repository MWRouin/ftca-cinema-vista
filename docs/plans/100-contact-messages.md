# Plan: Store contact form messages

Status: active · Issue: #100 · Branch: `100-store-contact-form-messages-in-the-database-instead-of-opening-the-visitors-mail-app`

## Context

The contact form opens the visitor's mail app (`mailto:`), so visitors without one can't send anything and the club keeps no record. Messages go to a small TypeScript service that stores them in Postgres. The site stays a static export.

## Decisions

- **TypeScript service in this repo** (`server/`), sharing the message model with the form: one schema for the fields and their checks, used by both.
- **Database:** the app's user and database already exist (created outside this repo). The service only needs a connection string. One table, `contact_messages`, no indexes until messages are queried.
- **Migrations, EF-style:** on startup the service reads its applied-migrations table, applies the missing ones in order, then starts serving.
- **Honeypot:** a field named `summary`, labelled "Brief summary of your message (leave empty)", hidden from people. Filled means spam: dropped, but answered as a success.
- **Docker-ready:** settings from environment variables, logs to stdout, no local state.

## Open

- HTTP framework and migration tool (see the issue thread / next session).

## Milestones

1. **Reply contact on the form.** Done: method selector with icons, per-method checks.
2. **Service:** shared model, `POST /messages`, health endpoint, CORS, honeypot, rate limit, body size cap.
3. **Database and migrations:** the table and the startup migration step.
4. **Form wiring:** post to the service with sending, success and error states in both locales, email fallback on failure.
