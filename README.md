# Calllog

A clean, single-page interview log for a team, hosted on Netlify.

People create an account, the admin approves them, and every approved person can log
interviews and see the whole team's log. Each entry has, in this order:

1. **Time**: when the interview happened (starts at now; change it if you log later)
2. **Name**: who did the call (starts as your account name)
3. **Interview with**: who the interview was with
4. **Country**: that person's nationality (optional; suggests country names as you type and shows a flag)
5. **Details**: a few sentences about the interview
6. **ETC**: anything else that happened during the interview (optional)

- **Accounts with approval.** New sign-ups wait until the admin approves them. The admin
  can decline requests, remove access later and set a new password for anyone.
- **Shared log.** One list with columns in that same order, newest first, with search
  across every field. On phones each entry becomes a card.
- **Own entries.** People edit or delete their own entries. The admin can delete any entry.
- **Light and dark.** Follows the device setting and works on phones.

## How it's built

| Part    | What                                                                                        |
| ------- | ------------------------------------------------------------------------------------------- |
| Page    | Vite + React 19 + TypeScript, plain CSS                                                     |
| API     | One Netlify Function at `/api/*` (`netlify/functions/api.ts`)                               |
| Logic   | `src/server/api.ts`, a framework-free `Request → Response` handler                          |
| Storage | Netlify Blobs in production, JSON files in `.data/` locally                                 |
| Sign-in | scrypt password hashes and signed HttpOnly session cookies (`node:crypto`, no auth service) |

## Run it locally

You need Node 24 (pinned in `.mise.toml`, so `mise install` sets it up) and pnpm.

```bash
pnpm install
```

```bash
cp .env.example .env
```

Edit `.env` and set your own values:

| Variable           | Purpose                                                                                                     |
| ------------------ | ----------------------------------------------------------------------------------------------------------- |
| `ADMIN_EMAIL`      | The one email address that becomes the admin.                                                               |
| `ADMIN_SETUP_CODE` | A private code the admin enters once when creating their account, so nobody else can claim `ADMIN_EMAIL`.   |
| `SESSION_SECRET`   | A long random string (32+ characters) that signs sign-in cookies. Generate one with `openssl rand -hex 32`. |

```bash
pnpm dev
```

Open http://localhost:6200. Choose **Create account** and use `ADMIN_EMAIL`. A setup-code
field appears; enter `ADMIN_SETUP_CODE` and you're signed in as the admin.

Optional demo data (with `pnpm dev` running) adds three team members, one pending request
and a few interviews. The demo logins are listed at the top of the script:

```bash
node --env-file=.env scripts/seed-dev.mjs
```

Local data lives in `.data/`. Delete that folder to start fresh.

## Checks

```bash
pnpm test
```

```bash
pnpm typecheck && pnpm lint && pnpm build
```

## Deploy to Netlify

1. In Netlify, choose **Add new site → Import an existing project** and pick this GitHub
   repository. The build settings come from `netlify.toml` (`pnpm build`, publish `dist`,
   functions in `netlify/functions`).
2. Under **Site configuration → Environment variables**, add `ADMIN_EMAIL`,
   `ADMIN_SETUP_CODE` and `SESSION_SECRET` (a fresh value, not your local one).
3. Deploy. Netlify Blobs needs no setup; the function creates the `calllog` store on first use.
4. Open the site and create the admin account as above.

Alternatively, with the Netlify CLI: `netlify init` and then `netlify deploy --prod`.

## Admin guide

- **People** (only the admin sees this tab) lists new requests at the top. Approve or decline each one.
- **Remove access** signs that person out everywhere straight away. **Give access** restores it.
- **Set password** replaces someone's password and signs them out. Share the new one privately.
- Signing out ends all of your sessions, on every device.

## Not in this version

File attachments, password-reset emails, exports and more than one admin.
