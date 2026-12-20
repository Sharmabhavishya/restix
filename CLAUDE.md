# ResTix: notes for Claude Code sessions

@AGENTS.md

Campus ticket exchange. Read docs/ARCHITECTURE.md first, docs/BUILD_LOG.md for current state.

## Rules that must not be broken

- **No payment code of any kind** (no gateways, escrow, payouts, fake checkout).
- Every database access goes through `src/server/*`. User actions use `asUser(viewer.id, ...)`
  so RLS applies. `asSystem` is only for: profile creation at sign-in, analytics, rate limits,
  maintenance, the viewer lookup and the landing page's aggregate counts. Justify any new use.
- Server actions and route handlers re-check access with `getViewer()` + `writeBlockReason()`
  (or a role check). Never trust ids, roles, prices, statuses or verification from the client.
- The email-domain rule lives only in `src/lib/email-domain.ts` + `ALLOWED_EMAIL_DOMAINS`.
- Redirects built from user input go through `safeNext()`.
- Every form with a server action uses `useFormAction` (`src/lib/use-form-action.ts`), never `useActionState` directly:
  it keeps answers after an error, survives a lost connection and stops Enter from sending.
- Public listing text must not contain contact details (`containsContactDetails`).
- Schema changes are new files in `supabase/migrations/` (never edit an applied one in a deployed
  environment). Update docs/DATABASE.md and add RLS tests in tests/integration/rls.test.ts.
- Never present sample data (`events.is_fixture`) as real activity.
- Copy voice: casual Gen Z in product moments, plain and exact for safety, money, rules, errors
  (docs/DESIGN.md).

- **Dark mode first (owner's hard rule, 16 Dec 2026).** Nearly everyone uses ResTix in dark mode. Design,
  look at and screenshot every change in dark mode before light, and never ship a surface that stays white
  in dark. Use the colour tokens in `globals.css`; a fixed hex needs a dark value (`light-dark()`). Photos,
  the yellow sticker, QR codes, the white homepage tape (owner's choice) and one main button per view are the
  only bright things. E2E runs dark by default.

## Commands

```bash
npm run db         # local Postgres (PGlite) on :54329; --reset via npm run db:reset
npm run db:samples # 50 sample fests for local testing (--remove takes them away); refuses any other host
npm run dev        # http://localhost:3000, dev sign-in panel on /sign-in
npm test           # unit + integration
npm run typecheck && npm run lint
npm run build && npm run test:e2e
```

## Gotchas

- Next.js 16: `proxy.ts` not middleware; request APIs are async; see docs/NEXT16_NOTES.md.
- The `postgres` driver returns camelCase columns (`transform: toCamel`) in app code, but the
  standalone scripts in `scripts/` use plain snake_case.
- Dates display and parse in IST (`src/lib/format.ts`); never `new Date(datetimeLocalValue)`.
- E2E runs against the last production build; rebuild after code changes.

## Current state (snapshot 8 Nov 2026, new laptop)

- Production URL: https://restixsnu.vercel.app (ResTix SNU, Shiv Nadar University students).
- 42 commits on `master`; last commit 3 Nov 2026 ("Pre-launch pass 2"). Two pre-launch passes are
  done (docs/BUILD_LOG.md, end of file).
- Open items (BUILD_LOG "Known limitations / next actions"): exercise real Google sign-in on a
  Supabase project, confirm Vercel Hobby commercial-use terms, institutional review of privacy and
  terms, manual screen-reader pass. Not built on purpose: auto-hold after N reports, push/email alerts.
- Untracked, not part of the app: `ResTix_Privacy_Terms_Safety_Draft.txt` (legal draft to review
  against the code), `demo-screenshots/` (light/dark screens + a ChatGPT brief for a Remotion demo
  video), `logo-options/` (logo candidates). Don't commit them unless asked.
- New laptop: `node_modules`, `.data` and `.env.local` came across via OneDrive; if `npm run db` or
  `npm run dev` misbehaves, reinstall (`npm ci`) and re-check Node (built on Node 24).
