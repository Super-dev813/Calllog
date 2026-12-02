# Calllog — design

## Intent

A single web page, hosted on Netlify, where a team logs the interviews they have had.
People sign up, one admin approves them, and every approved person can see the whole
team's interview log. The page must feel clear and smart, in the spirit of Apple's design:
calm, spacious, legible, no clutter.

## Goals

- Sign up with name, email and password. New accounts are **pending** until approved.
- Exactly **one admin**, the account whose email matches the `ADMIN_EMAIL` setting.
  Signing up with that email also requires the private `ADMIN_SETUP_CODE`, so nobody else
  can claim it first; that account is approved and admin from the start.
- The admin approves or rejects pending sign-ups, can revoke access later, and can set
  a new password for any user (there are no reset emails).
- Approved users log interviews with exactly these fields, shown in this order in the form
  and as the columns of the list (owner, 2026-12-03):
  1. Time (pre-filled with the current time, editable)
  2. Name, meaning who did the call (pre-filled with the account name, editable)
  3. Interview with, meaning who the interview was with
  4. Country, meaning the nationality of the person the interview was with (optional, owner
     2026-12-03; free text with country-name suggestions, with a flag shown for known names)
  5. Details, a few sentences
  6. ETC, anything else that happened during the interview (optional)
- Everyone approved sees all entries in one list, newest first, with a search box that
  matches every field.
- Users edit or delete their own entries. The admin can delete any entry.

## Non-goals (v1)

File uploads, password-reset emails, exports, multiple admins, rate limiting.

## Anti-goals

- Client and interview details must never be readable by anyone who isn't signed in and approved.
- No cluttered dashboard look.

## Approaches considered

1. **Netlify Forms.** No code, but submissions are only visible in the Netlify dashboard
   and there are no logins or shared list, so it can't meet the goals.
2. **Static page + Netlify Function + Netlify Blobs (chosen).** Everything lives in one
   Netlify site, with no external database or account. A hand-rolled sign-in uses
   Node's `crypto`, scrypt for hashes and HMAC-signed session cookies.
3. **External auth/DB (Supabase, Auth0).** More features, but it adds a second service
   and extra setup for one small team page.

Netlify Identity is deprecated, so it was ruled out.

## How it works

- Frontend: Vite + React + TypeScript, a single page, plain CSS styled after Apple
  (system font, `#f5f5f7` canvas, white rounded cards, `#0071e3` accent, frosted header,
  dark mode through `prefers-color-scheme`).
- Backend: a single Netlify Function at `/api/*`. All logic lives in a framework-free
  `createApi({ store, secret, adminEmail, now })` that maps `Request` to `Response`,
  so tests run it in memory.
- Storage: a small `KvStore` interface. `BlobStore` (Netlify Blobs, strong consistency)
  is used in production, `FileStore` (`.data/` JSON files) in local dev and `MemoryStore` in tests.
- Local dev: a Vite middleware plugin serves `/api/*` through the same `createApi`, so
  `pnpm dev` runs the whole page with no Netlify CLI.
- Sessions: an HttpOnly, SameSite=Lax cookie with `uid.version.exp.hmac`, valid for 30 days. The user's
  status and a per-user session version are checked again on every request, so sign-out,
  revoke and password reset end existing sessions immediately. Every write
  must be `application/json`, which blocks cross-site form posts.

## Left to the builder

Exact copy, spacing and component breakdown. Error messages should be short and human.
