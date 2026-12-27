# Job jacket setup and review

> **Scope update (2026-12-23):** These instructions cover the manual job jacket, the stable identity migration and the existing synthetic preview configuration. Reviewed PDF extraction and supplier order preparation are planned in [DELIVERY_PLAN.md](DELIVERY_PLAN.md). No new provider keys or paid deployment are required for the manual slice.

Use synthetic jobs and PDFs only. This implementation stops at manual job jackets; it does not implement ordering, stock, scheduling, work orders, or AI.

## Configure and inspect the connection

From the repository directory, run `npm ci`. Create ignored `.env.local` if it does not exist (no tracked `.env.example` is currently provided). Set `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY`, and `APP_ORIGIN=http://localhost:3000`. The URL and publishable key are sufficient for the web application; an admin/service-role key must not be configured in the deployment. `.env.local` is ignored by Git.

Run `npm run check:connection`. This is read-only and prints only statuses, not the URL, key, or provider response bodies. A successful Auth connection does not establish that migrations or staff access are ready. On 2026-10-26 the supplied hosted project returned Auth HTTP 200; the jobs probe returned PGRST205 (table not visible/applied), and public signup was enabled. No hosted mutation was performed by that check.

## Inspect and apply the migration

For a fresh project, apply migrations 001–005 in filename order. The user has confirmed 001–004 on the existing synthetic project, as well as hosted role checks and retained-job availability after app restart. Skip the already applied migrations there. Migration 005 was verified locally only. Any hosted application of 005 is a separate operator-approved rollout.

1. [202610260001_job_jacket.sql](../supabase/migrations/202610260001_job_jacket.sql) adds staff capabilities, jobs, portions, material requirements, append-only notes, attachment metadata, and audit events; server-checked RPCs for changes; and a private `job-pdfs` bucket with read/insert policies.
2. [202610260002_explicit_client_grants.sql](../supabase/migrations/202610260002_explicit_client_grants.sql) removes all default anonymous/authenticated table privileges (including TRUNCATE/TRIGGER/REFERENCES) and grants only the intended authenticated reads. This is necessary because managed-project default grants can be broad. It does not alter staff records or delete data. If 001 is already applied, run only 002 next.
3. [202610270003_intake_references.sql](../supabase/migrations/202610270003_intake_references.sql) adds nullable PN and design-associate text columns and replaces `save_job` while preserving its authorization, transaction, version conflict, and audit behavior. Existing PJ/PO values and related records remain intact. Older payloads omit the new keys without erasing saved values; explicit null/blank clears them. No backfill is performed. Apply the entire file (including its transaction) before starting/deploying the milestone 1a app. If it errors, do not continue with the new app; inspect the error and any still-open SQL transaction first.
4. [202610270004_explicit_job_conflict.sql](../supabase/migrations/202610270004_explicit_job_conflict.sql) retains that function's data/permission semantics but changes the deterministic stale-version exception from retryable SQLSTATE `40001` to `PT409`. This prevents PostgREST retries and returns an immediate conflict. Apply this whole file after 003; do not modify/replay the already applied 003. A corresponding CLI history repair, only after verifying an SQL-Editor-applied migration, is `supabase migration repair 202610270004 --status applied`.
5. [202612230005_stable_jacket_identity.sql](../supabase/migrations/202612230005_stable_jacket_identity.sql) updates retained portions and materials in place, preserves the full-jacket API and rejects removal of referenced rows. For an approved upgrade from 004, apply only 005 before relying on stable identities. Retain 005 if rolling back the application. Verify a synthetic edit/reopen after rollout and compare the portion and material IDs before and after the edit. See [milestone 1b](STABLE_IDENTITY.md).

None of the migrations has Salesforce calls, AI services, rates, inventory, calendar, or work-order tables. None creates an Auth account or enables a staff member. Keep the existing staff login; this upgrade needs no new account or runtime credential.

The migration expects Supabase's existing `auth` and `storage` schemas. Do not execute it against an unrelated PostgreSQL database. It creates named objects once and is intentionally not an overwrite/reset script. If any of these objects already exist, inspect the difference rather than dropping tables or rerunning part of the file. Back up an existing populated project first.

### Fresh Supabase preview

Use one migration runner. Let the Supabase GitHub integration apply the committed files on a new branch. For a standalone empty project, use `supabase login`, `supabase link --project-ref <preview-ref>`, `supabase migration list --linked` and `supabase db push --linked --dry-run`. Verify the target and expected order above before an approved `supabase db push --linked`. Supply credentials privately. Do not bootstrap the schema in SQL Editor or a seed step. The staff inserts below are account setup only.

### Recover a preview reporting 42P07 on staff

Only 001 creates the seven application tables. There is no second setup SQL file. Running those files in SQL Editor can install the schema without recording CLI versions. Replaying 001 then fails at its first statement. A later migration cannot run ahead of that failure. A partial setup, a different relation called staff or two deployment runners could also explain the collision.

1. In the Supabase Dashboard select the **failed preview branch**. Check its project ref and deployment log for the exact file, commit and failing statement. Pause competing runs. In SQL Editor run [the read-only inspection](../scripts/inspect-preview.sql). If history_table exists, also run `select version from supabase_migrations.schema_migrations order by version;`. Compare with `supabase migration list --linked` after linking that exact preview. Inspect the source branch separately if every new preview inherits the problem. Do not change production history as a preview workaround.
2. If 001 is already recorded, check the target ref, duplicate runners and any external bootstrap SQL. If the schema is partial, versions are unknown, or any definition differs, stop and review the discrepancy before any repair. Never drop staff, reset a populated database or mark versions based on table presence alone.
3. For missing history, save the version list and verify a backup. Compare against a clean database at the suspected version and original deployment evidence. The report is a starting point. Compare columns, constraints (including staff.id → auth.users.id), indexes, enabled RLS, full policy expressions, RPC definitions and grants, private bucket settings and Storage policies. Verify 002 removed broad table and sequence grants, 003 added both checked columns, 004 introduced PT409 and 005 preserves child IDs. Later save_job definitions replace earlier ones. The existing project's reported 001–004 rollout does not prove a preview's state or establish 005.
4. Only for a fully verified migration missing from that preview's history, run `supabase migration repair --linked --status applied <version>` with its exact filename prefix, oldest first. This records history without executing application SQL. Recheck the list and dry run. For example, a verified 001–004 database should now propose only 202612230005 at this revision. A complete 001–005 database should propose nothing. Leave genuinely pending changes for approved rollout.
5. Retry the preview deployment from the Dashboard and check its logs and history again. Confirm existing synthetic staff login, permissions, private PDF access and job reopen. If the failed branch is inaccessible, send the branch ref and redacted deployment log to Supabase support before attempting a repair.

After applying, rerun `npm run check:connection`. Expected: Auth 200, jobs endpoint exists and anonymous access is denied. In Storage verify `job-pdfs` is **private**, with a 20 MiB limit and PDF MIME type. Inspect the new public tables and enabled RLS in the dashboard. This check alone does not verify authenticated upload/download.

The connection probe also requests the new intake columns without authentication. Code `42703` means they are not visible yet; inspect migration history and the schema/cache before using the updated app. An access-denied response alone does not establish successful RPC behavior. Follow [MILESTONE_1A.md](MILESTONE_1A.md) for authenticated save/reopen/search and clearing checks.

### Hosted stale-edit failure and any existing retrying backend

The first hosted verifier reached `FAIL stale edit rejected`. The function's old `40001` business exception matches a [documented Supabase/PostgREST retry issue](https://supabase.com/kb/troubleshooting/high-cpu-and-infinite-transaction-retries-when-using-custom-error-codes-in-rpc-functions). Migration 004 uses the documented `PT409` alternative. After applying 004, the user confirmed no repeating 40001 errors remained and supplied a successful hosted result through the stale-version/reference-unchanged check. The anonymous column probe alone cannot establish this fix; authenticated conflict verification is required for other projects too.

Supabase notes that already-looping backends may survive the function change. If Postgres logs continue repeating `40001` for the test, identify that exact `process_id` in Logs Explorer. This read-only SQL helps match a candidate without displaying query bodies/customer values:

```sql
select pid, state, query_start, wait_event_type, wait_event
from pg_stat_activity
where usename = 'authenticator' and query ilike '%save_job%'
order by query_start;
```

Only after matching a PID to the repeated stale-test `40001` log entries, an administrator can stop that confirmed backend with `select pg_terminate_backend(<confirmed_pid>);`. Do not terminate all authenticator sessions or paste logs/query bodies into chat. If no such loop exists, no termination is needed. The app's publishable key cannot inspect/terminate these backends; this is an operator step. Once 004 and any necessary targeted cleanup are complete, restart the matching app and rerun `npm.cmd run "verify:hosted"`.

## Create the first staff login

1. In Supabase Authentication settings, disable **Allow new users to sign up**. Leave email/password sign-in enabled. The app has no public signup screen; the provider setting closes direct public registration too. See [Auth configuration](https://supabase.com/docs/guides/auth/general-configuration).
2. In Authentication → Users → Add user → Create new user, enter your email and privately choose a strong password. For this administrator-created first account, use the dashboard's auto-confirm option if appropriate; do not disclose the password in chat, files, or repository history. A dashboard login and an application Auth user are separate accounts. This first version uses password sign-in; it has no invitation/password-reset callback UI. Configure SMTP and the full invitation/reset flow before inviting real trial staff.
3. Copy that new Auth user's UUID. In SQL Editor, run the following after replacing `AUTH_USER_UUID`. This enables only the milestone-1 workspace capabilities. Do not insert into `auth.users` directly.

```sql
insert into public.staff
  (id, display_name, active, job_read, job_edit,
   attachment_read, attachment_upload, note_add)
values
  ('AUTH_USER_UUID'::uuid, 'Project owner', true, true, true, true, true, true);
```

4. Run `npm run dev`, open `http://localhost:3000`, and sign in with that Auth email/password. The server validates the Auth user and current staff record. A valid Auth account alone cannot open jobs.
5. Create a synthetic jacket with two portions and one private PDF. Close/reopen its URL. Create a second Auth user and insert a second staff record for an authorized reviewer: `job_read=true`, `attachment_read=true`, `note_add=true`, `job_edit=false`, `attachment_upload=false`, `active=true`. Sign in in a separate browser/profile and reopen the same URL; verify persisted details/PDF and attributed notes. Give a third synthetic reviewer `attachment_read=false` and verify the PDF endpoint is denied even when its ID is known. Set `active=false` to disable an existing account immediately.

All initial staff capabilities apply to **all jobs in this single workspace**. They do not establish the final business permission matrix or allow rates/work orders. No staff-management UI is included. Provisioning and disabling are explicit administrator operations outside the browser app.

## Enable the hosted reviewer and PDF-restricted reader

Each verifier email must belong to a Supabase Auth user **and** an enabled row in `public.staff`. An Auth user alone cannot open pmPLUS. Use the configured synthetic project and two distinct email addresses you control; reuse any suitable existing accounts instead of creating duplicates.

1. In Authentication → Users, create an email/password user for each test role, choosing each password privately. Ensure the email is confirmed (use the dashboard's auto-confirm option for administrator-created test accounts if available). These are application Auth users, not additional Supabase dashboard/team members. The current app does not provide an invitation/password-reset callback flow.
2. Copy each new Auth user's UUID. In SQL Editor replace the two placeholders below with those UUIDs, then run the insert. Do not use the existing editor's UUID. If either staff row already exists, inspect its capabilities instead of repeating the insert; the plain insert deliberately does not overwrite existing staff permissions.

```sql
insert into public.staff
  (id, display_name, active, job_read, job_edit,
   attachment_read, attachment_upload, note_add)
values
  ('REVIEWER_AUTH_UUID'::uuid, 'SYNTHETIC reviewer',
   true, true, false, true, false, true),
  ('RESTRICTED_AUTH_UUID'::uuid, 'SYNTHETIC restricted reader',
   true, true, false, false, false, true);
```

Both can read jobs and add attributed notes; neither can create/edit jobs or upload PDFs. Only the reviewer can download PDFs. These capabilities cover all jobs in this workspace, so this recipe is for the synthetic acceptance accounts, not the final production role matrix. The Auth user's email is used for login; the matching UUID connects that user to staff permissions. No email/password is stored in this SQL or a migration.

3. With the app running, run `npm.cmd run "verify:hosted"` from the app repository. At the editor prompt use the existing editor account, then provide the reviewer and restricted-reader emails at their respective prompts. Enter passwords only in the hidden terminal prompts. On 2026-10-28 the user reported both sections passed, superseding the earlier skipped results. This recipe remains available for repeat checks; keep reporting skips if an account is unavailable.
4. For repeat persistence review, retain a synthetic job URL, restart the app without resetting Supabase, and reopen it as the reviewer. On 2026-10-28 the agent restarted the app and the user reported everything remained available, closing that case as operator-reported. Actual-device checks remain.

## Optional synthetic fixture provisioning

For a dedicated synthetic project, `npm run seed:synthetic` provisions four fixture Auth identities, one multi-portion jacket, an attributed note, and a generated valid synthetic PDF. It requires `SYNTHETIC_SEED_CONFIRM=synthetic-project-only` and a temporary `SUPABASE_SERVICE_ROLE_KEY` in the ignored local environment. This admin key is used only by the explicit provisioning script; remove it afterward. The manual first-login steps above require no service key.

The script generates a random fixture password into ignored `.local/synthetic-login.txt` and a PDF into `.local/synthetic-intake.pdf`. It refuses to reset existing fixture users. If it stops partway through, inspect the synthetic project's users/tables before retrying; it is not an atomic provisioning transaction. Never run it against a project containing real staff under those fixture addresses. Keep the generated password private.

## Run the verification

- `npm run typecheck` — TypeScript.
- `npm test` — real migration/RPC/RLS behavior in file-backed PostgreSQL via PGlite, restart persistence, second-user reads, notes, stale updates, rejected writes, attachment policies, disabling, recovery states, and input/file checks.
- `npm run build` — production application build.
- `npm run verify:hosted` — interactive smoke test against your running app and configured hosted provider after 001–004. Enter passwords privately at the hidden terminal prompts; they are never saved or printed. Creates a retained synthetic jacket/PDF/note, checks exact decimals, PJ/PO and PN/salesperson persistence, summary fields, older-payload preservation, explicit clearing, and download bytes, then optionally checks a second reviewer and a PDF-restricted reader. Skipped accounts are explicitly reported; use only synthetic records. No admin key is needed.
- `npm run test:browser` — built Next.js app plus a loopback-only synthetic Supabase-protocol harness. Requires Chrome. Checks complete manual intake, two portions, attachment bytes/access, notes, reopening across accounts, and desktop/tablet/phone layouts. Screenshots/traces go into ignored `test-results/`.

The browser harness uses the real SQL migration and RLS, but **emulates Supabase Auth, REST transport, and Storage transport**. It is test code, not a fallback or deployment option, and does not certify hosted Supabase behavior. The separate hosted smoke test in the login steps remains required. No browser localStorage is used for job persistence. The tests never read the hosted `.env.local` values; their local provider/origin overrides are explicit.

Browser tests use app port 3100 and provider port 54329 so a live review on port 3000 can continue. Do not deploy `tests/support/provider.ts`; its known fixture passwords and emulated tokens are exclusively for isolated tests.

The CSP allows Next's eval-based debugger only in development, following [Next.js guidance](https://nextjs.org/docs/app/guides/content-security-policy). Production excludes eval; inline framework scripts/styles are allowed in this initial policy.

## Deployment and remaining operational work

For the outstanding phone/tablet review, see [DEVICE_PREVIEW.md](DEVICE_PREVIEW.md) and the separate free `render.preview.yaml`. A service/HTTPS URL has not been provisioned yet. The original `render.yaml` below selects paid Starter; it is not the Free preview configuration.

The [Render blueprint](../render.yaml) builds and starts the Node app; it provisions nothing until intentionally applied. Set the three runtime environment variables and exact HTTPS `APP_ORIGIN`; bind to Render's supplied port. If the hosting Git repository contains this checkout inside a `pmPLUS/` folder, set Render's root directory to that folder. Apply database migrations before the release, then run the hosted smoke test. No web-service disk is authoritative.

Before real data: approve the staff matrix, hosted region, retention/deletion, operator ownership and recovery targets; disable public signup; configure auth email and invitation/reset handling; agree a controlled staff-PDF upload policy or add malware scanning; automate independent encrypted database **and PDF** backups; and complete the restore drill in [ADR 001](ARCHITECTURE_DECISION.md). This milestone does not claim those operational gates have passed. Authorized readers can download and redistribute PDFs; the app does not provide document DRM. The application itself generates no signed download links. Supabase Storage read permission also supports provider-signed URLs if an authorized user calls that API directly; treat those as bearer links until expiry and include that limitation in the real-data access review.
