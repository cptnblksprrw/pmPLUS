# Milestone 1 setup and review

Use synthetic jobs and PDFs only. This implementation stops at manual job jackets; it does not implement ordering, stock, scheduling, work orders, or AI.

## Configure and inspect the connection

From the repository directory, run `npm ci`. Copy `.env.example` to `.env.local` only if the file does not exist. Set `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, and `APP_ORIGIN=http://localhost:3000`. The URL and publishable key are sufficient for the web application; an admin/service-role key must not be configured in the deployment. `.env.local` is ignored by Git.

Run `npm run check:connection`. This is read-only and prints only statuses, not the URL, key, or provider response bodies. A successful Auth connection does not establish that migrations or staff access are ready. On 2026-10-26 the supplied hosted project returned Auth HTTP 200; the jobs probe returned PGRST205 (table not visible/applied), and public signup was enabled. No hosted mutation was performed by that check.

## Inspect and apply the migration

Apply these two migrations in filename order:

1. [202610260001_job_jacket.sql](../supabase/migrations/202610260001_job_jacket.sql) adds staff capabilities, jobs, portions, material requirements, append-only notes, attachment metadata, and audit events; server-checked RPCs for changes; and a private `job-pdfs` bucket with read/insert policies.
2. [202610260002_explicit_client_grants.sql](../supabase/migrations/202610260002_explicit_client_grants.sql) removes all default anonymous/authenticated table privileges (including TRUNCATE/TRIGGER/REFERENCES) and grants only the intended authenticated reads. This is necessary because managed-project default grants can be broad. It does not alter staff records or delete data. If 001 is already applied, run only 002 next.

Neither migration has Salesforce calls, AI services, rates, inventory, calendar, or work-order tables. Neither creates an Auth account or enables a staff member.

The migration expects Supabase's existing `auth` and `storage` schemas. Do not execute it against an unrelated PostgreSQL database. It creates named objects once and is intentionally not an overwrite/reset script. If any of these objects already exist, inspect the difference rather than dropping tables or rerunning part of the file. Back up an existing populated project first.

Preferred repeatable method, with the official [Supabase CLI](https://supabase.com/docs/guides/deployment/database-migrations): authenticate locally using `supabase login`, link the intended project using `supabase link --project-ref <project-ref>`, review `supabase db push --dry-run`, then run `supabase db push`. Supply database credentials privately when the CLI requests them. Verify the linked project before pushing. The CLI records the migration version; do not put a database password in shell arguments or commit it.

For a fresh project without the CLI, open its SQL Editor and run each **entire migration file**, in order, as the project administrator. Read any error before proceeding. This route does not automatically register versions in CLI migration history. If you later adopt CLI migrations, link that same project and use `supabase migration repair 202610260001 --status applied` and `supabase migration repair 202610260002 --status applied` only after checking the entire schema/policies match; then inspect `supabase migration list`. Do not both apply through the editor and blindly push the same versions.

After applying, rerun `npm run check:connection`. Expected: Auth 200, jobs endpoint exists and anonymous access is denied. In Storage verify `job-pdfs` is **private**, with a 20 MiB limit and PDF MIME type. Inspect the new public tables and enabled RLS in the dashboard. This check alone does not verify authenticated upload/download.

## Create the first staff login

1. In Supabase Authentication settings, disable **Allow new users to sign up**. Leave email/password sign-in enabled. The app has no public signup screen; the provider setting closes direct public registration too. See [Auth configuration](https://supabase.com/docs/guides/auth/general-configuration).
2. In Authentication → Users → Add user → Create new user, enter your email and privately choose a strong password. For this administrator-created first account, use the dashboard's auto-confirm option if appropriate; do not disclose the password in chat, files, or repository history. A dashboard login and an application Auth user are separate accounts. This first version uses password sign-in; it has no invitation/password-reset callback UI. Configure SMTP and the full invitation/reset flow before inviting real trial staff.
3. Copy that new Auth user's UUID. In SQL Editor, run the following after replacing `AUTH_USER_UUID`. This enables only the milestone-1 workspace capabilities. Do not insert into `auth.users` directly.

```sql
insert into public.staff
  (id, display_name, active, job_read, job_edit,
   attachment_read, attachment_upload, note_add)
values
  ('903b5d56-3c33-446e-b42a-706b423a6c09'::uuid, 'Project owner', true, true, true, true, true, true);
```

4. Run `npm run dev`, open `http://localhost:3000`, and sign in with that Auth email/password. The server validates the Auth user and current staff record. A valid Auth account alone cannot open jobs.
5. Create a synthetic jacket with two portions and one private PDF. Close/reopen its URL. Create a second Auth user and insert a second staff record for an authorized reviewer: `job_read=true`, `attachment_read=true`, `note_add=true`, `job_edit=false`, `attachment_upload=false`, `active=true`. Sign in in a separate browser/profile and reopen the same URL; verify persisted details/PDF and attributed notes. Give a third synthetic reviewer `attachment_read=false` and verify the PDF endpoint is denied even when its ID is known. Set `active=false` to disable an existing account immediately.

All initial staff capabilities apply to **all jobs in this single workspace**. They do not establish the final business permission matrix or allow rates/work orders. No staff-management UI is included. Provisioning and disabling are explicit administrator operations outside the browser app.

## Optional synthetic fixture provisioning

For a dedicated synthetic project, `npm run seed:synthetic` provisions four fixture Auth identities, one multi-portion jacket, an attributed note, and a generated valid synthetic PDF. It requires `SYNTHETIC_SEED_CONFIRM=synthetic-project-only` and a temporary `SUPABASE_SERVICE_ROLE_KEY` in the ignored local environment. This admin key is used only by the explicit provisioning script; remove it afterward. The manual first-login steps above require no service key.

The script generates a random fixture password into ignored `.local/synthetic-login.txt` and a PDF into `.local/synthetic-intake.pdf`. It refuses to reset existing fixture users. If it stops partway through, inspect the synthetic project's users/tables before retrying; it is not an atomic provisioning transaction. Never run it against a project containing real staff under those fixture addresses. Keep the generated password private.

## Run the verification

- `npm run typecheck` — TypeScript.
- `npm test` — real migration/RPC/RLS behavior in file-backed PostgreSQL via PGlite, restart persistence, second-user reads, notes, stale updates, rejected writes, attachment policies, disabling, recovery states, and input/file checks.
- `npm run build` — production application build.
- `npm run verify:hosted` — interactive smoke test against your running app and configured hosted provider. Enter passwords privately at the hidden terminal prompts; they are never saved or printed. Creates a retained synthetic jacket/PDF/note, checks exact decimal persistence and download bytes, then optionally checks a second reviewer and a PDF-restricted reader. Skipped accounts are explicitly reported; use only synthetic records. No admin key is needed.
- `npm run test:browser` — built Next.js app plus a loopback-only synthetic Supabase-protocol harness. Requires Chrome. Checks complete manual intake, two portions, attachment bytes/access, notes, reopening across accounts, and desktop/tablet/phone layouts. Screenshots/traces go into ignored `test-results/`.

The browser harness uses the real SQL migration and RLS, but **emulates Supabase Auth, REST transport, and Storage transport**. It is test code, not a fallback or deployment option, and does not certify hosted Supabase behavior. The separate hosted smoke test in the login steps remains required. No browser localStorage is used for job persistence. The tests never read the hosted `.env.local` values; their local provider/origin overrides are explicit.

Browser tests use app port 3100 and provider port 54329 so a live review on port 3000 can continue. Do not deploy `tests/support/provider.ts`; its known fixture passwords and emulated tokens are exclusively for isolated tests.

The CSP allows Next's eval-based debugger only in development, following [Next.js guidance](https://nextjs.org/docs/app/guides/content-security-policy). Production excludes eval; inline framework scripts/styles are allowed in this initial policy.

## Deployment and remaining operational work

The [Render blueprint](../render.yaml) builds and starts the Node app; it provisions nothing until intentionally applied. Set the three runtime environment variables and exact HTTPS `APP_ORIGIN`; bind to Render's supplied port. If the hosting Git repository contains this checkout inside a `pmPLUS/` folder, set Render's root directory to that folder. Apply database migrations before the release, then run the hosted smoke test. No web-service disk is authoritative.

Before real data: approve the staff matrix, hosted region, retention/deletion, operator ownership and recovery targets; disable public signup; configure auth email and invitation/reset handling; agree a controlled staff-PDF upload policy or add malware scanning; automate independent encrypted database **and PDF** backups; and complete the restore drill in [ADR 001](ARCHITECTURE_DECISION.md). This milestone does not claim those operational gates have passed. Authorized readers can download and redistribute PDFs; the app does not provide document DRM. The application itself generates no signed download links. Supabase Storage read permission also supports provider-signed URLs if an authorized user calls that API directly; treat those as bearer links until expiry and include that limitation in the real-data access review.
