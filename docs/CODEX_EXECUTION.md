# Continuous Codex execution

Prepared 2026-12-23. This is the operational queue and checkpoint for the procurement-first plan, not a replacement for the requirements or approval of every planned milestone.

## Start or resume

1. Read [AGENTS.md](../AGENTS.md), [README.md](../README.md), [DECISIONS.md](DECISIONS.md), [DELIVERY_PLAN.md](DELIVERY_PLAN.md), [WORKFLOWS.md](WORKFLOWS.md), [DATA_MODEL.md](DATA_MODEL.md), and the relevant [AGENT_PROMPTS.md](AGENT_PROMPTS.md) slice. Verify the queue against current code, migrations, tests and Git history.
2. Confirm the owner has explicitly named the IDs approved for this run. The suggested initial batch is BASE-01, BASE-02, ID-01, ID-02 and PDF-01 (design only). No tasks are authorized solely by appearing here. Later tasks need explicit batch authorization and any listed gate. Scope conflicts go to the owner; the delivery plan and confirmed decisions control product requirements.
3. Inspect branch, status, diff and head; use a dedicated non-main development branch/worktree. Preserve unrelated work; stop if overlapping edits cannot be reconciled. One writer at a time. Do not force-push/reset, change remote or history, publish branches, merge or deploy without approval.
4. Select the first eligible approved task whose dependencies are satisfied. Change its state to IN PROGRESS and record the intended checks. Inspect/plan, implement the narrow slice, validate it, inspect the diff, and record evidence. Make a small descriptive local commit including its task update when possible, then continue immediately. Do not stage unrelated changes. If committing is unavailable, record that fact and preserve the diff.
5. A task can be DONE only if its stated acceptance criteria and applicable local checks pass. Review gates remain separate even if code is DONE. Record skipped checks as NOT RUN with cause. For a blocked task, state why, what is needed, and which other authorized tasks can proceed. Do not silently substitute mock results for real ones. A prior IN PROGRESS task is a recovery checkpoint; inspect existing changes before rewriting or restarting.
6. Stop once the authorized queue is exhausted, an unresolved critical failure prevents safe progress, all remaining tasks are blocked, a material decision/gate requires approval, or the execution/time/usage limit is reached. Do not run an unchecked infinite retry loop; try at most two targeted repairs for an unchanged failure then record the blocker. Never bypass security, disable tests, invent business policy or expand scope to keep busy.

## Baseline at preparation

Reviewed main at `64ad4c745a57ad53692a5d32f78048c7723a240c` (December procurement-first docs update). Source contains implemented manual job jackets, notes/PDF flow, PN/DA refinements and optimistic concurrency, with migrations 001–004. Migration `202610270004_explicit_job_conflict.sql` deletes all portions on an existing-job save and reinserts them; the app already carries UUIDs in its jacket payload. This is the identity-preservation prerequisite before dependent records. No later procurement features are established by the December planning commit.

October verification is historical and operator-reported where documented in [MILESTONE_1.md](MILESTONE_1.md) and [MILESTONE_1A.md](MILESTONE_1A.md). This preparation did not execute the app/tests or contact Supabase. Current baseline recovery and actual-device acceptance remain open. No deployment, paid service, hosted migration or external provider is approved by this file.

## Validation and evidence

- Check current package scripts and Node version (README requires Node 24). Use `npm ci` in an isolated checkout when dependencies are needed; do not update the lockfile merely to work around an unavailable registry or tool.
- For implementation, run `npm run typecheck`, `npm test`, and `npm run build`. Run `npm run test:browser` after building for UI/auth/workflow changes (requires Chrome, loopback provider 54329/app 3100). Add focused failing-then-passing regressions for each risk. Use PGlite and the existing synthetic provider harness, not the configured hosted database. Build/test without live keys loaded; never print environment values. No lint command is currently defined. Document environment failures rather than claiming checks passed.
- For database changes use new additive migrations, upgrade populated synthetic data and check RLS/grants, old payloads, conflict/version behavior, wrong-job IDs, history, and rollback on rejected writes. No edits to 001–004; no hosted migration application or seed/reset as part of this loop. Preserve private PDFs, safe uploads and manual workflows.
- Keep separate evidence for (a) synthetic local harness, (b) hosted acceptance, (c) actual devices and (d) real operational trial. Hosted sign-in/retest, actual phone/tablet and session expiry require the owner/access, using synthetic data and the existing setup/preview instructions. Work from mocks while those are unavailable if relevant local checks pass. A hosted or actual-device defect that undermines correctness/security must be assessed before dependent work.
- For external extraction, lookup, portal or email integrations: design provider, private data, credentials, cost, retention, failure/retry and manual fallback first and obtain separate approval. No unapproved requests, live data, account provisioning, purchase/checkout or automatic sends. Real-data operational gates in the ADR and stage 11 remain mandatory.

## Queue

Status: TODO (not started), IN PROGRESS, BLOCKED, DONE (specified local task evidence). Gates shown below are in addition to the explicit run authorization. Follow the linked stage's full acceptance criteria in DELIVERY_PLAN.md and AGENT_PROMPTS.md; the queue summarizes them, not relaxes them.

| ID | Dependencies | Status | Deliverable and acceptance / gate |
| --- | --- | --- | --- |
| BASE-01 | — | DONE | Re-establish local synthetic baseline (stage 0/1/1a). Inspect current environment and migration state; run typecheck, tests, build and browser tests where available, record exact outcomes and remaining hosted/device checks. No rebuild of 1/1a. For ID work, typecheck/tests/build must succeed; unavailable browser tooling must be explicitly recorded and resolved before UI acceptance. |
| BASE-02 | BASE-01 | TODO | Check baseline regressions and document handoff (prompt 2b). Fix demonstrated local defects only; document operator/device checks separately. If no defects, record a no-change result. Actual-device and hosted acceptance are separate from this local task. |
| ACCEPT-01 | BASE-01 | TODO | Hosted recovery and actual-device acceptance using prompt 2b / SETUP / DEVICE_PREVIEW. Requires operator availability, safe configured synthetic instance and approval for any service provisioning; not part of first batch. Record device/browser, sign-in, session refresh/expiry, save/reopen, PDF access and unknowns; historical pass is not current evidence. |
| ID-01 | BASE-01, BASE-02 | TODO | Stage 1b design: inspect migration 004, model, RPC, UI and tests. Specify retained UUIDs, scoped inserts/updates, ordering, duplicate/cross-job IDs, removal of referenced rows and transactional conflict behavior; identify a safe additive migration and tests. Stop if a material unresolved removal/ownership decision arises. |
| ID-02 | ID-01 | TODO | Implement 1b only. Prove upgraded populated data, stable IDs/links across edits, safe referenced removal, old PN/DA omitted vs null, stale conflict, authorized and rejected writes, rollback/audit, existing UI flow. Protect identifiers rather than rebuild foundation. Do not apply migration on hosted instance. |
| ENG-01 | BASE-01 | TODO | Optional engineering hygiene: incremental split of oversized route/component where justified; CI for isolated typecheck/test/build if feasible. No product behavior rewrite; separate authorization; local checks and review workflow before enabling hosted execution. |
| PDF-01 | ID-02 | TODO | Stage 2 design only: draft bounded extraction contract, supported fields/source references/unknowns, review/correction, duplicate/retry behavior, security/privacy, provider alternatives/cost and failure/manual fallback; outline synthetic fixtures and tests. Record proposed design for approval, not a chosen provider. |
| PDF-02 | PDF-01 | TODO | Stage 2 synthetic implementation behind deterministic fake, after design review/approval and explicit task authorization. Manual upload and intake fallback; structured candidates/provenance, correction then authorized persisted jacket, missing fields, retries and failures; no external provider or real PDFs. |
| PDF-03 | PDF-02 | TODO | Evaluate and integrate an approved extraction provider, only after separate provider/key/data/cost/privacy approval; prove bounded failure/manual fallback and source accuracy with approved examples. Synthetic extraction demo may proceed without this task; live capability cannot be claimed until verified. |
| CAT-01 | PDF-02 | TODO | Stage 3 synthetic/manual catalogue. Reuse verified supplier/variant/unit SKU; persist provenance and reviewed additions, flag uncertain/mismatch; no live lookup until separately approved. |
| SUN-01 | CAT-01 | TODO | Stage 4 reviewed configurable sundries, explicit quantity/unit, linked history and dismissal, deduplicate on rerun; no invented compatibility or automatic quantity formulas. |
| STOCK-01 | SUN-01 | TODO | Stage 5 compatible stock and atomic reservations, shortages (100/150 -> 50), reserved-sale rejection, idempotency/concurrency; draft separate by job PO/supplier with snapshots. |
| DUE-01 | STOCK-01 | TODO | Stage 6 timing, 21-day default, manual early/date override and unknowns; readiness signal/lead-time policy needs business review before treating it as cleared. No automatic order or payment subsystem. |
| PLAY-01 | DUE-01 | TODO | Stage 7 approved playbook versioning and synthetic portal/email preparation with reuse, mismatch/handoff and duplicate controls; separate preparation from employee checkout/send. Inspect TinyFish POC and obtain approval before any runtime integration; no live supplier mutation in tests. |
| CONF-01 | PLAY-01 | TODO | Stage 8 manual confirmation, provenance/ETA, partial/wrong receipt and stock idempotency, backorders, delivery variants. Email ingestion remains independently gated. Demonstrate full synthetic 2–8 procurement workflow. |
| CAL-01 | CONF-01 | TODO | Stage 9 calendar and readiness with explainable warnings, portion/supply-only handling; separate scope approval. |
| WO-01 | CAL-01 | TODO | Stage 10 work orders with approved or labeled synthetic rates, authorization and immutable issued history; business calculations/rate access approval required. |
| TRIAL-01 | CONF-01 | TODO | Stage 11: synthetic end-to-end review then separately approved narrow procurement pilot or broader trial after CAL-01/WO-01. Actual-device/hosted acceptance, permissions, invitations, retention, secure provider access, deployment and independent backup/restore gates required before real records. |

## Open questions and checkpoints

Use [BUSINESS_DISCOVERY.md](BUSINESS_DISCOVERY.md) for owner interview answers and [DECISIONS.md](DECISIONS.md) for the resulting confirmed decisions. Do not duplicate the full question list here. When a task is blocked, link the relevant existing question or identify a new question there with owner and impact. In particular, PDF provider approval, SKU verification authority, sundry compatibility, readiness/lead-time policies, supplier playbooks/credentials, and confirmation mailbox remain unresolved.

Current checkpoint:
- Last verified planning reference: main commit `64ad4c745a57ad53692a5d32f78048c7723a240c`.
- Local synthetic baseline verified on `work` from `d62a420` with Node 24.22.3, npm 11.19.1, installed packages matching `package.json`, and checked-in migrations 001–004. Next task: BASE-02.
- Pending operator work: ACCEPT-01; no free Render preview URL confirmed; hosted connection/retest and actual Samsung tablet/iPhone Safari/session checks remain open.
- Owner-authorized Cloud batch: BASE-01, BASE-02, ID-01, ID-02 and PDF-01 (design only). No real system changes.

After each task append/update a short handoff (do not store secrets or actual records):

| Date / task ID | Status | Checks and results (or NOT RUN + reason) | Change/commit reference | Blocker or required approval | Next eligible ID |
| --- | --- | --- | --- | --- | --- |
| 2026-12-23 / planning | Prepared | Repo documentation, implementation and migration reviewed; no tests executed | This documentation change; prior baseline above | First batch launch and remaining operator checks | BASE-01 |
| 2026-12-23 / BASE-01 | DONE | `npm run typecheck` passed, `npm test` 6 passed, `npm run build` passed. `npm run test:browser` could not launch because `/opt/google/chrome/chrome` is absent. Both original workflows passed with the installed Chromium 156.0.8078.79 via `npm run test:browser -- --config .local/playwright-cloud.config.mjs`. No lint script is defined. | BASE-01 commit on `work` | Chrome channel, fresh hosted sign-in/recheck, session refresh/expiry and actual devices NOT RUN. No local test used hosted credentials. | BASE-02 |

The Cloud browser run imported the tracked Playwright configuration into an ignored `.local` wrapper and changed only browser selection and path resolution. To reproduce it where Chrome is unavailable, set `use.channel` to `undefined` and `use.launchOptions.executablePath` to the installed Chromium binary, resolve `testDir` and `outputDir` from the repository root, and set both web server working directories to that root. Keep the tracked configuration, tests, and loopback services intact.

Treat task state and commit/diff as authoritative together. Since a commit cannot contain its own hash, record the task ID in the commit message; an optional later checkpoint may link the exact SHA. If the session stops mid-task, preserve its work and record what remains rather than marking it DONE. A fresh Codex session should resume with the latest branch and queue, never relying solely on chat history.
