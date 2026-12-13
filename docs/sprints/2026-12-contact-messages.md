# Contact messages stored in a database (2026-12-08 to 2026-12-13)

Issue #100, plan [100-contact-messages](../plans/100-contact-messages.md).

## Shipped
- **Reply contacts on the form:** the sender says how to reach them back (email, phone or WhatsApp, with icons), up to five contacts, the same method allowed twice (dd77199, this commit).
- **Honeypot:** a hidden `summary` field ("Brief summary of your message") that only bots fill (c2892c2, label fixed in this commit).
- **Contact API in `server/`** (a97bf0d): a TypeScript service (Hono, Drizzle, postgres.js) sharing its rules with the form through `src/lib/contact-message.ts`. `POST /messages` and `GET /health`, CORS, honeypot, body size cap, rate limit per browser under a per-IP ceiling (IPv6 counted by `/64`). It creates its database if missing and applies Drizzle migrations on start. Ships as a distroless image (138 MB).
- **Form wired to the API** (this commit): sending, sent and failed states in English and French. On failure the text is kept, with retry, "Send by email" and "Copy message". The address comes from `.env.production` / `.env.development`. The server now exposes `Retry-After` and accepts 32 KB bodies.
- **Deployed:** the API runs on the VM behind a Cloudflare Tunnel at `cineamateur-hlif-api.mwrouin.com`. A production test message was stored, and is kept as message #1.

## Decisions
- **A small service instead of making the site dynamic:** moving the site to server rendering or ISR was too big a change for one feature. The site stays static on GitHub Pages.
- **Not Supabase:** the owner's choice.
- **TypeScript, not Python:** the service shares the message rules and types with the form.
- **Database:** no role scripts and no indexes. The owner's own tool creates each app's user (with `CREATEDB`), and indexes wait until messages are actually queried.
- **Migrations:** applied on start, EF style, with the database created on first start.
- **Validation:** Zod only on the server. The form applies the same rules natively, so the page ships no Zod.
- **The form stays prerendered** (not client-only), for SEO.
- **Rate limit per browser (IP and User-Agent)** so people on one café Wi-Fi aren't blocked together. A per-IP ceiling stops a bot from dodging it by changing its User-Agent. A proof-of-work challenge (ALTCHA) waits until real spam appears.
- **Distroless (glibc) over Alpine (musl):** it runs Node's official build, which Node fully supports, and has no shell. It costs 3 MB more to download.
- **VM layout:** standalone Compose stacks. Postgres creates the `db` network and one Cloudflare tunnel creates the `tunnel` network; apps join those and open no ports.
- **Names use `ftca-hlif`,** because FTCA covers other clubs too.
- **The fallback never opens the mail app on its own.** The visitor chooses to retry, email or copy.

## Left over
- **Ship the site:** merge this branch and deploy. Until then the live form still opens the mail app (plan milestone 4).
- **Reading messages:** nobody is told when one arrives, and they can only be read with `psql`. A notification or an admin page needs an issue.
- **Image delivery:** CI type-checks the server but doesn't build its image. Images are built and copied to the VM by hand; publishing to GitHub's registry would replace that.
- **VM side, untracked:** a Cloudflare Tunnel Health Alert, and bumping the `cloudflared` image tag now and then.
- **Dark mode:** the failure message's red border and icon are dim, because the theme's `destructive` red is a dark fill colour.
- **Repo layout:** moving the site into its own folder (like `server/`) was postponed to another sprint. Untracked.
- **Single instance:** the rate limit lives in memory, so the service must run as one instance.
