# Milestone 1 — manual job jacket

> **Scope update (2026-12-23):** Historical implementation/verification record. The later procurement-first plan includes reviewed AI extraction and supplier order preparation; neither is implemented in this milestone. See [DELIVERY_PLAN.md](DELIVERY_PLAN.md).

Implemented 2026-10-26 under the approved architecture. Scope stops at intake, persisted job details/portions/material requirements, private source PDFs, and attributed notes. Orders, stock, reservations, calendar/readiness, work orders/rates, AI, and integrations remain unimplemented.

Follow-up: the user subsequently confirmed applying permission migration 002. That is operator confirmation, not an independent hosted ACL inspection. [Milestone 1a](MILESTONE_1A.md) adds optional PN/design associate and updates intake guidance; it requires new migration 003. The original check record below describes milestone 1's earlier verification rather than replacing the newer record.

## What changed

| Files | Purpose |
| --- | --- |
| `src/app/`, `src/components/workspace.tsx` | Responsive staff login and job workspace; create/edit/reopen a jacket; portions/materials, explicit unknowns, private upload/download, notes and refresh. |
| `src/lib/model.ts`, `src/lib/server/` | Shared validation, decimal quantity text, current-user/staff checks, origin checks, bounded input, safe file handling and generic errors. |
| `supabase/migrations/` | Shared PostgreSQL schema, row-level security, explicit capability checks, transactional writes/audit, optimistic edit versions, immutable private object keys and pending/ready/failed upload states. Follow-up migration 002 removes broad managed-project default grants. |
| `supabase/config.toml`, `.env.example`, `render.yaml` | Local provider configuration and deployment inputs; no infrastructure is automatically provisioned. |
| `scripts/`, `tests/`, `playwright.config.ts` | Safe connection probe, optional synthetic provisioning, generated fictional PDF, SQL restart/access tests, and browser workflow checks with a separate synthetic provider harness. |
| `package.json`, lockfile, TypeScript/Next configuration, `.gitignore` | Reproducible app/tool dependencies, scripts, and exclusions for secrets/test/runtime records. |
| `README.md`, `DECISIONS.md`, `DELIVERY_PLAN.md`, `ARCHITECTURE_DECISION.md`, `SETUP.md` | Approval status, implemented scope, setup/first-login instructions, validation boundaries and operational gates. |

All runtime database/file requests carry a verified staff session. The app uses no service-role credential. The optional standalone fixture-provisioning script is explicitly administrative. Synthetic access is workspace-wide; staff cannot self-enable or change permissions. Notes snapshot the author name and database timestamp. Job changes and their before/after audit are committed together. External PO references are not unique keys. Blank business fields are saved as null and shown as Unknown. Known quantities require a unit; decimal values travel as text and are stored as PostgreSQL numeric.

PDF uploads require a current authorized staff account, a valid job, allowed size/type/signature, and a checksum. A pending metadata record precedes the immutable object upload; the server downloads/verifies the bytes before finalizing it. Interrupted uploads remain visibly pending, with an uploader reconciliation action; a missing object becomes failed and can be uploaded again. Pending/failed files are not offered as completed downloads. Downloads recheck staff and bucket permissions and checksum, return attachment disposition, and disable caching.

## Verification performed

- Production build and TypeScript checking passed.
- Four automated SQL/validation tests passed. The tests execute both unmodified application migrations in PGlite PostgreSQL with broad Supabase-style default grants, close/reopen a file-backed database, and read the saved multi-portion job and author-attributed note as a second user. They verify stale-save rejection and rollback, explicit units, immutable object policies, direct client write/self-escalation/truncation/sequence-access denial, anonymous/restricted PDF denial, immediate account disabling, and pending/failed recovery transitions.
- Browser end-to-end verification passed against the built Next.js app and synthetic provider harness: manual two-portion intake, source PDF bytes, notes, refresh/reopen, and a second staff account at phone size. Authorized download succeeds; restricted/anonymous requests fail. Origin mismatch fails. Competing saves return a conflict.
- Inspected desktop and phone screenshots. Layouts stack without horizontal overflow; source PDF download and notes remain available. Browser screenshots and traces are ignored local artifacts, not business records.
- Hosted read-only connection checks succeeded without printing configuration values: Auth HTTP 200; public signup is now disabled; jobs endpoint now exists and returns HTTP 401 / PostgreSQL 42501 for anonymous access. The user applied the base schema and first-staff setup, signed in privately, and confirmed success. Through the signed-in app, a retained `SYNTHETIC hosted Cedar House` jacket was entered with vinyl/carpet portions, a material quantity/unit, visible unknowns, and the generated synthetic PDF. The app showed a successful shared save and a ready Private PDF/download link, exercising actual hosted RPC/RLS/Storage upload and verification. The user subsequently confirmed applying follow-up permission migration 002.
- Confirmed `.env.local` and the personalized `.local/first-staff.sql` are ignored by Git. No personal email, credentials, or real PDFs were added to tracked source files.

## Remaining gaps and how to review

The app and synthetic workflow are implemented. **Follow-up hosted verification:** through milestone 1a the user confirmed migrations 001–004, editor save/read/PDF/conflict checks, reviewer/restricted-reader checks, and retained-job availability after the agent restarted the app. See [MILESTONE_1A.md](MILESTONE_1A.md). Session refresh/expiry and actual-device verification remain open. Local harness evidence remains distinct from operator-reported hosted results. The interactive `npm run verify:hosted` runner uses privately entered credentials and needs no admin credential. Do not replay already applied migrations.

Desktop/tablet/phone viewport checks use Chrome on Windows; actual Samsung and iPhone/Safari device behavior still needs review. No mobile/offline client or live collaboration transport was added. Staff see current shared records when opening or refreshing; stale edits are rejected. Unknowns can remain saved, so source checking is a staff note/workflow responsibility rather than an invented approval rule.

Provider invitations/password-reset callbacks, final role matrix, malware scanning or controlled-upload policy, independent encrypted database/PDF backup automation and restore drill, retention/deletion, operator ownership, and production deployment remain gates before real business data. No real installation trial or later milestone is claimed. See ADR 001 for recovery targets and storage/provider portability tradeoffs.

To review: sign in, create a clearly named synthetic job with two portions and a known material quantity/unit, leave some fields blank, attach `tests/fixtures/synthetic-intake.pdf`, save, add a source-checked note, and reopen its URL in a second authorized account. Confirm the unknown fields remain visible. Repeat the download with a job reader lacking attachment access, and disable that account to verify denial. Keep all review data synthetic.
