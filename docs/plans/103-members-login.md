# Plan: Members login

Status: active · Issue: #103 · Branch: `103-member-accounts-sign-in-invitations-and-admin-pages`

## Context

Club members get an account and sign in on the site, and a club admin manages the accounts from admin pages. The site stays a static export on GitHub Pages. Accounts live in the API in `server/` (Hono, Drizzle, Postgres on the VM), which already stores the contact messages. An earlier draft of this plan used Firebase because the site had no backend; `server/` removed that reason.

## Scope

- **Members** sign in and see their portrait next to the language and theme buttons, with a menu: **My profile** (their `/people/<id>/` page) and **Sign out**. They change nothing, and there is no members-only content yet.
- **Admin:** a system account, not a person, that invites members, blocks, unblocks and deletes them, makes password reset links, and browses the invitations and the sign-in history.
- **The new site pages are client-only** (sign-in, accepting an invitation, password reset, admin), at unlinked `noindex` addresses outside the sitemap. Public pages carry no login code: every page only checks for a stored token, and the members code loads when there is one; the admin code loads only after an admin signs in. That code is public anyway: every check happens in the API.

Out of scope: sign-up, sending email, profile editing, members-only content, changing one's own email or password.

## Design decisions

### Accounts and sign-in

- **One `accounts` table for members and admins,** with a role. A member account belongs to exactly one person (`person_id`, unique); an admin account belongs to none. A person who is also an admin has two accounts.
- **Login is an email and a password.** Members choose their email when they accept their invitation. Stored lowercase and unique, only in Postgres, never in the repo.
- **Passwords** are hashed with Node's built-in scrypt (no native package in the distroless image), with the settings stored beside each hash so they can change later. 8 to 128 characters. A sign-in with an unknown email still runs a hash, so the response time doesn't reveal which emails have accounts.
- **Bearer tokens, not cookies.** The site (`cineamateur-hlif.com`) and the API (`…mwrouin.com`) are different sites, and browsers block cookies set by another site. Sign-in returns a random token; the API stores only its SHA-256 hash; the site keeps the token in `localStorage` and sends it as `Authorization: Bearer`. Any script on the site could read it; accepted because members can't change anything and the site runs no third-party or user-written scripts. Revisit before members can edit anything or see private data (a cookie on an `api.cineamateur-hlif.com` subdomain, which needs the domain's DNS moved from OVH to Cloudflare).
- **Session lifetime** is fixed and configurable: 90 days for members, 1 day for admins.
- **Admin accounts are managed only by a command in the image** (`docker exec <container> node dist/accounts.mjs create-admin <email>`; also reset its password and remove it), never through the API, so a stolen admin token can't create admins or lock the owner out. The command generates the password and prints it once.
- **Rate limits** on sign-in, accepting an invitation and resetting a password: per browser under a per-IP ceiling, like `/messages`, with their own counters.

### Invitations

- **Their own table, per person,** since a first invitation exists before its account. Only for people without an account: the API refuses the others, and checks again on acceptance.
- `used_at` is set when the invitation is accepted and the account created. `revoked_at` is set only on an open invitation: replaced by a newer one for the same person, or revoked by the admin. A used invitation never changes again: blocking or deleting the account doesn't touch it. Invitations are kept as history.
- **Valid 7 days, one use.** The API returns the token once and the admin page builds the link (`/<locale>/members/#invite=<token>`), so the token sits in the fragment, out of GitHub Pages' logs and out of referrers. The admin sends the link by hand (WhatsApp, email).
- The admin page picks the person from `people.json`; the API doesn't have that file and doesn't check the id.

### Password resets

- **Their own table, per account** (deleted with it). The admin makes a link, valid 24 hours and once; a newer one revokes the open one. It sets a new password only, not the email, ends the account's open sessions and signs the member in. Refused for a blocked account.

### Sessions and history

- **Sessions are ended, not deleted** (`ended_at`, `end_reason`: `signed_out`, `blocked`, `password_reset`, `ended_by_admin`), so the table is the sign-in history.
- **A session records its `Origin`,** the site that created it. The token lives in that site's `localStorage`, so it can't change.
- **Activity history.** The IP and the User-Agent do change during a session (another network, a browser update), so they go in a `session_activity` table: one row per session, IP (full address) and User-Agent (raw, at most 512 characters), with `first_seen_at` and `last_seen_at`. It's written at sign-in and on every signed-in request (one upsert). A session's last use is its latest activity, not stored twice. This is what shows a stolen token being used elsewhere, which a sign-in IP alone can't. Browser-declared data, so not proof. Recorded, not enforced: binding a session to its User-Agent would end it at every browser update.
- **Every record is kept:** no retention rule for now, activity rows included.
- **Blocking** sets `blocked_at` and ends the account's sessions; sign-in then answers `blocked`. **Deleting** removes the account, its sessions and its reset links; its invitations stay, and the person can be invited again.
- Invitations and reset links record which admin created them.

### API

Error bodies are codes, as for `/messages`, so the site translates them.

| Route | Who | Does |
|---|---|---|
| `POST /auth/sign-in` | anyone | email and password → session token |
| `POST /auth/accept-invitation` | anyone | invitation token, email and password → account and session token |
| `POST /auth/reset-password` | anyone | reset token and password → session token |
| `GET /auth/me` | signed in | role, person id, email |
| `POST /auth/sign-out` | signed in | ends this session |
| `GET /admin/accounts` | admin | accounts with status and last activity |
| `POST /admin/accounts/:id/block`, `…/unblock`, `DELETE /admin/accounts/:id` | admin | member accounts only |
| `POST /admin/accounts/:id/password-reset` | admin | → reset token |
| `GET /admin/invitations`, `POST /admin/invitations`, `POST /admin/invitations/:id/revoke` | admin | list, create (→ token), revoke |
| `GET /admin/sessions`, `POST /admin/sessions/:id/end` | admin | history with each session's activity (all, or one account's), end one |

## Milestones

**M1. Accounts and sign-in (server).** The five tables (accounts, invitations, password resets, sessions, session activity) and their migration, the `/auth` routes, the admin command and its bundle in the image, CORS for the new routes, settings, `server/AGENTS.md`. Checked with curl against a throwaway Postgres.

**M2. Admin API (server).** The `/admin` routes, checked the same way, including that a member token gets `403` on every one of them.

**M3. Site: sign-in and member menu.** Sign-in, invitation and reset pages under `/<locale>/members/`; the auth store outside React with "signed out" as its server snapshot; the portrait button and menu on desktop and in the mobile drawer. Check that public pages' JavaScript doesn't contain the members code.

**M4. Site: admin pages.** `/<locale>/admin/`, loaded after an admin signs in: accounts, invitations (person picker, copy link), reset links, sign-in history.

**M5. Wrap up.** Image and settings deployed on the VM, docs, sprint log.

## Later

- Sending email (invitations, self-service password reset).
- Cookie sessions on an API subdomain, before members can edit anything or see private data.
- Members-only content, profile editing, changing one's own password.
- Reading contact messages from the admin pages.
- A retention rule for the activity history (IPs are personal data).
