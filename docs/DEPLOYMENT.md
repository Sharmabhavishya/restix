# Deployment

**Status:** ResTix has not been deployed by the build process, and real Google sign-in has
not been exercised (no credentials were available). Everything below is the procedure; each
step says how to verify it. Plan details were checked against vendor docs on 27 October 2026.

## 0. Choose hosting honestly

| Piece | Suggested | Free-tier facts that matter |
| --- | --- | --- |
| Database + Auth | Supabase Free | 500 MB database, 50,000 monthly active users, 5 GB egress. **Free projects pause after 1 week of inactivity.** **No automatic backups** on Free (see section 8). 2 active free projects. |
| App | Vercel Hobby, *if eligible* | Hobby is "non-commercial, personal use only". Vercel's definition of commercial use includes "advertising the sale of a product or service". ResTix charges nothing and processes no payments, but its listings advertise students' tickets for sale, so **ask Vercel support before launching on Hobby**, or use a host whose free tier allows this, or Vercel Pro. Cron jobs on Hobby run at most daily (ResTix needs one daily job). |

Sources: vercel.com/docs/plans/hobby, vercel.com/docs/limits/fair-use-guidelines, supabase.com/pricing.

## 1. Environment variables

See `.env.example`. Production values:

| Variable | Value |
| --- | --- |
| `DATABASE_URL` | Supabase **transaction pooler** string (port 6543), user `postgres.<ref>`, with the DB password |
| `DB_POOL_MAX` | `3`-`5` (serverless instances each open their own pool; a signed-in page uses up to 3 transactions at once) |
| `APP_URL` | `https://your-domain` (no trailing slash) |
| `AUTH_MODE` | `supabase` |
| `NEXT_PUBLIC_SUPABASE_URL` | `https://<ref>.supabase.co` |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | the project's publishable key (`sb_publishable_...`) |
| `ALLOWED_EMAIL_DOMAINS` | the verified institutional domains: `snu.edu.in` (exact) and `*.iitm.ac.in` (a domain family: the domain and addresses under it, never `alumni.*`). The full 94-college allowlist (SNU, 23 IITs, 3 BITS campuses, NITs, IIITs, IIMs, and universities) is synced in `.env.example` |
| `DEFAULT_COLLEGE_SLUG` | e.g. `snu` (the college that `TEST_EMAILS` testers join) |
| `OWNER_EMAILS` | comma-separated exact addresses that run the whole site. They may sign in and become platform admins when they do. Taking one off stops new grants, not the role: use `npm run admin:grant -- <email> none` |
| `CRON_SECRET` | 32+ random characters. |

Never set `DEV_AUTH_SECRET` or `RESTIX_LOCAL_PROD_TEST` in production. Dev sign-in is also
refused whenever `NODE_ENV=production` or `VERCEL` is set, as a second guard.

## 2. Supabase project

1. Create a project (region: Mumbai, `ap-south-1`, for campus latency).
2. Apply migrations from your machine, using the **session pooler or direct** connection
   (DDL is more reliable outside transaction mode):
   ```bash
   DATABASE_URL="postgresql://postgres.<ref>:<password>@aws-0-ap-south-1.pooler.supabase.com:5432/postgres" npm run db:migrate
   ```
3. Verify the server's role can act as a user (RLS depends on it):
   ```sql
   select pg_has_role('postgres', 'authenticated', 'member');  -- must be true
   select tableowner from pg_tables where schemaname = 'restix' limit 1;  -- postgres
   ```
4. **Data API:** Settings > API > Exposed schemas must NOT include `restix` (default is
   `public, graphql_public`). This keeps the tables unreachable with the public key.
5. Register the colleges. Migrations `20261214090000`, `20261218100000`, and `20261220110000` already add 94 verified
   colleges (SNU, 23 IITs, 3 BITS campuses, major NITs, top IIITs, top IIMs/management schools, and universities).
   Keep Vercel `ALLOWED_EMAIL_DOMAINS` synced with `.env.example` (`*.nits.ac.in,*.nith.ac.in,*.nitj.ac.in,*.nitjsr.ac.in,*.nitrr.ac.in,*.nitp.ac.in,*.nitgoa.ac.in,*.nitdelhi.ac.in,*.nita.ac.in,*.iiitdm.ac.in,*.iiitl.ac.in,*.iiitp.ac.in,*.iiitm.ac.in,*.iiitdmj.ac.in,*.iima.ac.in,*.iimb.ac.in,*.iimcal.ac.in,*.iiml.ac.in,*.iimidr.ac.in,*.iimk.ac.in,*.xlri.ac.in,*.mdi.ac.in,*.spjimr.org,*.iift.edu,*.iift.ac.in,*.ashoka.edu.in,*.flame.edu.in,*.krea.edu.in,*.plaksha.edu.in,*.du.ac.in,*.srcc.edu,*.ststephens.edu,*.hinducollege.ac.in,*.lsr.edu.in,*.hansrajcollege.ac.in,*.dtu.ac.in,*.jadavpuruniversity.in,*.coeptech.ac.in,*.vjti.ac.in,*.annauniv.edu,*.pec.edu.in,*.pec.ac.in,*.rvce.edu.in,*.pes.edu,*.bmsce.ac.in,*.daiict.ac.in,*.lnmiit.ac.in,*.srmist.edu.in,*.siu.edu.in,*.sibmpune.edu.in,*.sitpune.edu.in,*.scmspune.ac.in,*.sibm.edu,*.christuniversity.in,*.nmims.edu.in,*.nmims.edu,*.snuchennai.edu.in` appended to the existing 49-college list).
   Add any additional colleges later with the script:
   ```bash
   DATABASE_URL=... npm run college:add -- --slug snu --name "Shiv Nadar University" --short SNU --domain snu.edu.in
   DATABASE_URL=... npm run college:add -- --slug some-college --name "Full Name" --short "Short" --domain college.ac.in --subdomains
   ```
   Confirm the official name and domain with the institution first. Then add the domain to
   `ALLOWED_EMAIL_DOMAINS` (`college.ac.in`, or `*.college.ac.in` with `--subdomains`) and redeploy.
   A college also needs a moderator from that college (`npm run admin:grant`) to add its events
   and approve event requests; moderators only act on their own college.

## 3. Google OAuth client

1. Google Cloud console > APIs & Services > Google Auth Platform > Clients > Create client >
   **Web application**.
2. Authorised JavaScript origins: `https://your-domain` (and `http://localhost:3000` only while testing).
3. Authorised redirect URIs: `https://<ref>.supabase.co/auth/v1/callback` (shown on Supabase's
   Google provider page).
4. Consent screen scopes: `openid`, `.../auth/userinfo.email`, `.../auth/userinfo.profile`. No
   sensitive scopes, so no Google verification review should be needed.
5. Audience: if the institution's Google Workspace admin creates the client inside the
   institution's Workspace, choose **Internal** (only institution accounts can even reach the
   consent screen). Otherwise **External**; ResTix still rejects other domains itself.
6. Workspace policies can block third-party apps. If sign-in shows "access blocked", the
   Workspace admin must allow the OAuth client (Admin console > Security > API controls).
   Do not weaken ResTix's domain check to work around this.

## 4. Supabase Auth

1. Authentication > Providers > Google: enable, paste the client ID and secret.
2. Authentication > URL configuration: Site URL `https://your-domain`; Redirect URLs add
   `https://your-domain/auth/callback`.
3. Optional hardening: reject other domains before an auth user is even created, with a
   "Before User Created" hook (Authentication > Hooks), for example:
   ```sql
   create or replace function public.restix_before_user_created(event jsonb) returns jsonb
   language plpgsql as $$
   begin
     -- Exact domains, and domain families (the domain or any subdomain, except alumni ones).
     if not (split_part(lower(event->'user'->>'email'), '@', 2) = any (array['snu.edu.in'])
             or exists (select 1 from unnest(array['iitm.ac.in', 'goa.bits-pilani.ac.in']) f(d)
                        where split_part(lower(event->'user'->>'email'), '@', 2) = f.d
                           or (split_part(lower(event->'user'->>'email'), '@', 2) like '%.' || f.d
                               and split_part(lower(event->'user'->>'email'), '@', 2) !~ '(^|\.)alumni[^.]*\.'))) then
       return jsonb_build_object('error', jsonb_build_object('http_code', 403, 'message', 'Use your college account'));
     end if;
     return '{}'::jsonb;
   end $$;
   ```
   ResTix enforces the same rule on every request regardless; the hook only keeps stray
   accounts out of `auth.users`. Keep its domain lists in sync with `ALLOWED_EMAIL_DOMAINS`:
   when you add colleges there, add them here too, or the hook refuses those students first.
4. Consider a session time-box (Authentication > Sessions) if available on your plan, so an
   account that loses access to its institutional mailbox is signed out sooner.

## 5. Deploy the app

Vercel (if eligible) or any Node 20.9+ host:
```bash
npm ci && npm run build && npm start   # generic Node host
```
Set the environment variables, deploy, then open `https://your-domain/sign-in` and sign in with
an institutional account. Expected: Google account chooser (pre-filtered to the domain when one
domain is configured) -> back to ResTix -> "you're in. one sec." welcome page.

Verify the rejection path too: a personal Gmail must land on "That college isn't on ResTix yet".

## 6. First admin

The first person signs in normally, then from your machine:
```bash
DATABASE_URL=... npm run admin:grant -- your.name@snu.edu.in admin
```
Use `platform` instead of `admin` for the owner: that account runs every college, not only its own.

After that, admins grant roles in the app (Moderation > Accounts).

## 7. Daily maintenance

`vercel.json` schedules `GET /api/cron/maintenance` daily (03:00 IST). It needs `CRON_SECRET`.
Elsewhere, call it daily with `Authorization: Bearer <CRON_SECRET>`, or schedule
`select restix.purge_old_data();` with Supabase's pg_cron. Reads never depend on it.

## 8. Backups and recovery

Supabase Free has no automatic backups. At minimum, weekly:
```bash
pg_dump "$DIRECT_DATABASE_URL" --schema=restix --no-owner --format=custom -f restix-$(date +%F).dump
```
Store dumps privately (they contain student emails); keep about 4 weeks and delete older ones.
Restore into a fresh project after applying migrations with `pg_restore --data-only`.
If the project is paused for inactivity, restore it from the Supabase dashboard; data is kept.

## 9. Launch checklist

- [ ] `ALLOWED_EMAIL_DOMAINS` confirmed with the institution
- [ ] `restix` not in exposed schemas; `pg_has_role` check true
- [ ] Google sign-in works for an institutional account; Gmail is rejected
- [ ] First admin granted; a test event created (resale is open by default; restrictions are optional)
- [ ] No sample events in production (`select count(*) from restix.events where is_fixture` = 0)
- [ ] Cron returns 200 with the secret, 401 without
- [ ] Privacy and terms reviewed by the institution
- [ ] Hosting plan's terms confirmed for this use

## Email alerts (optional, free)

1. Make a new Gmail account only for ResTix (not your own: its password ends up on the server).
2. In that account turn on 2-Step Verification, then create an app password at
   https://myaccount.google.com/apppasswords.
3. Optional check on your own computer: put the two values in `.env.local`, then `npm run mail:test -- you@example.com`.
4. On Vercel add `SMTP_USER` (the address), `SMTP_PASS` (the app password, type it there yourself and nowhere
   else) and redeploy. Reports and requests go to that same address; set `ADMIN_ALERT_EMAIL` only to send
   them somewhere else.
5. Open Dashboard and tap "Send a test".

Personal Gmail is widely reported to stop at about 500 emails a day; ResTix stops itself at 400. If a college
mail server files the alerts as spam, or the limit gets tight, buy a domain and switch the same variables to a
mail service. Without these variables the switches stay hidden and nothing is sent.

The daily job now runs at 04:30 UTC (10 am in India), because it also sends the "still have it?" emails.

**Migrations run by themselves.** A push to `master` builds on Vercel; once the build succeeds, `scripts/release.ts`
applies new migrations to the live database and adds the fests in `scripts/real-events.ts` that it has never had. If
that fails, the deployment fails and the old version stays live. Previews never touch the database.
