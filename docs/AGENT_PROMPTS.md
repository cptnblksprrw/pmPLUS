# Starter prompts for AI building agents

Updated 2026-12-23. Use one agreed slice at a time with repository access. The current sequence is in DELIVERY_PLAN.md. Do not treat historical instructions as current scope limitations; AI-assisted extraction and supplier ordering preparation are now planned. No automated final checkout or email sending. Stop and review each result; do not implement later stages automatically.

## Current first task — recover baseline and close 1a

> Read AGENTS.md, README.md, DECISIONS.md, PROJECT_BRIEF.md, DELIVERY_PLAN.md, SETUP.md, DEVICE_PREVIEW.md and MILESTONE_1A.md; inspect current Git status/diff. The user resumed the existing Supabase project after a pause; confirm it is the intended project and check connection, sign-in and existing synthetic jacket, then rerun applicable local typecheck/tests/build. Use existing credentials privately and do not recreate accounts, replay migrations or reset data. October hosted role and retained-job/restart checks are already operator-reported passed; current actual-device and session refresh/expiry checks remain. Follow prompt 2b and the prepared synthetic HTTPS preview; no paid service or real data. Record present evidence and remaining gaps. Stop before new features.

## Historical prompts 1, 2, 2a and current device close-out 2b

Prompts 1/2/2a describe completed October milestones, including the original manual-only scope; don't repeat them. Prompt 2b remains relevant to the actual-device acceptance case, not a prohibition on the later revised plan. Historical references to old milestones 2–5 predate the December renumbering.

## 1. Review the foundation and propose architecture

> Read AGENTS.md and every document in docs/. Summarize the trial workflow, distinguish confirmed decisions from proposals, and identify only the open questions that block the first build slice. Propose one maintainable architecture for a responsive, authenticated, multiuser browser app with shared persistence and private PDF attachments. Explain operating costs, deployment, backups/recovery, and maintenance tradeoffs. Record the proposal in an architecture decision document. Do not implement features yet, add AI extraction, or assume Salesforce APIs. Do not request an AI API key; the initial workflow needs no AI runtime.

## 2. Build one usable job jacket

> Use the approved architecture decision and implement milestone 1 in docs/DELIVERY_PLAN.md. Build a complete manual intake-to-reopened-job workflow, including PDF attachment, job portions, materials, and attributed notes. Use synthetic data. Implement server-side access and shared persistence. Keep unknown fields visible. Verify persistence across users and attachment access restrictions. Report changed files, checks performed, and remaining gaps; do not proceed to later milestones.

## 2a. Next-agent handoff: refine the existing intake workflow

Historical implementation prompt: milestone 1a is now implemented. Preserve the original scope below as context, but do not repeat the implementation or replay migrations. See [MILESTONE_1A.md](MILESTONE_1A.md#prompt-2a-acceptance-audit) and use prompt 2b for the remaining acceptance work.

> Read AGENTS.md, README.md, and every document in docs/, particularly INTAKE_REFINEMENT_PLAN.md, DECISIONS.md, WORKFLOWS.md, DATA_MODEL.md, DELIVERY_PLAN.md, and ARCHITECTURE_DECISION.md. Inspect the current Git diff and implementation before editing. Preserve existing planning changes and unrelated user work. The app already implements milestone 1 using Next.js/TypeScript and Supabase Auth/PostgreSQL/private Storage. The document-review follow-up has only been planned; implement milestone 1a only, following INTAKE_REFINEMENT_PLAN.md.
>
> Preserve existing `po_reference` data and label it PJ / PO reference. Add nullable text fields `proposal_reference` (PN) and `design_associate` (salesperson name, without requiring an app account). Include PN in job summaries and existing reference search. Keep leading zeros and visible unknowns; do not require either reference, enforce a strict `03` prefix or uniqueness, or infer PN from PJ/PO. PJ usually matches the ordering PO. PN being distinct and both originating in Salesforce remains a working assumption, not a verified relationship or authorization for an integration.
>
> Clarify portion-entry guidance: group by product or distinct work scope, combining rooms using the same product where appropriate. Use existing name/scope fields; do not add a room model, automatically regroup existing jobs, or duplicate material quantities. Distinguish materials from labour/preparation/charges, retaining relevant work instructions in scope/notes. Keep scheduling unknowns visible but distinguish them from intake details. Use existing attributed notes for source-check records; do not build a new approval or checklist engine.
>
> Add a new additive migration after the existing migrations; do not rewrite applied migrations. Update validation, checked SQL RPCs, API responses, and UI together. Existing jobs, audit history, RLS, explicit grants, and optimistic concurrency must survive the upgrade. Missing new keys in older payloads must preserve stored PN/DA values; explicit null may clear them through an authorized edit. Do not convert omitted keys into null before SQL can distinguish them.
>
> Use synthetic data for all tests and hosted review records. The private references `tests/fixtures/sample_intake.pdf` and `tests/fixtures/sample_orderform.pdf` have already been visually and textually reviewed; the findings and clarifications are in the planning documents. Recheck their Git exclusion/tracking before any use. Do not copy their customer details, prices, quantities, or identifiers into source, docs, fixtures, logs, screenshots for sharing, or commits. Do not upload them for testing. If further inspection is necessary, keep it local and inspect pages visually as well as extracting text. Do not delete the sources or rewrite Git history.
>
> Verify the migration against a populated synthetic database, existing-job preservation, two-user save/reopen after restart, leading zeros, search by both references, unknown fields, explicit clearing, and older payloads preserving populated new fields. Exercise the combined-bedroom carpet/separate-bathroom-LVT example. Run the relevant existing persistence, stale-edit, authorization, and attachment-access checks, type checking, and production build. Review desktop/tablet/phone layouts and clearly distinguish viewport tests from actual-device verification. Check current package scripts instead of guessing commands.
>
> Inspect existing setup safely without displaying .env.local values, credentials, or personalized first-staff SQL. The user previously confirmed first staff sign-in and application of migration 002; older verification documents may not reflect those confirmations. Check current state rather than creating duplicate accounts or assuming old migrations must be replayed. Prepare exact instructions for the new migration and application rollout. Perform hosted checks where existing access permits; report operator/account/device-dependent checks honestly and do not claim them from local harness results. Keep customer PDFs private, including direct-download access, and retain the separate real-data deployment/recovery gates.
>
> Stop after milestone 1a. Do not add orders, stock, calendars, readiness rules, work orders, payment tracking or payment-based gates, QBO, Produced on Date, AI/OCR/extraction, automated messaging, Salesforce APIs, or accounting integration. Do not request an AI API key. QBO/Produced on Date and later scheduling/rate questions do not block this slice. Update the implementation/setup/verification documentation with actual results, keeping assumptions separate from confirmed decisions. Finish with changed files, checks and outcomes, migration/deployment instructions, remaining gaps, and a short staff review walkthrough. Do not implement later milestones.

## 2b. Close out milestone 1a acceptance

> Read AGENTS.md, docs/AGENT_PROMPTS.md (including all of 2a), INTAKE_REFINEMENT_PLAN.md, MILESTONE_1A.md, SETUP.md, DEVICE_PREVIEW.md, DELIVERY_PLAN.md, and the current Git diff. Milestone 1a is implemented; migrations 001–004 are operator-confirmed applied. Six SQL/validation checks, two Chrome browser workflows, type checking/build, and hosted editor/reviewer/restricted-reader checks passed. The user also confirmed the retained job remained available after the agent restarted the app. Do not rerun migrations, recreate the test accounts, or rebuild the intake features.
>
> Finish only actual-device acceptance work. Hosted role and retained-job/restart checks have passed as reported by the user; repeat them only when a relevant change or failure justifies regression checking. A free Render synthetic preview configuration is prepared in render.preview.yaml, but no service/URL or Render connection is confirmed. Follow DEVICE_PREVIEW.md, reuse the existing private repository and synthetic Supabase project, set the exact assigned HTTPS APP_ORIGIN, and do not provision a paid service without approval. Keep credentials private and report any remaining unavailable access honestly.
>
> Exercise sign-in, manual intake/save, reference search, refresh/reopen, visible unknowns, attributed notes, and synthetic PDF upload/download on an actual Samsung tablet and iPhone/Safari. Use a synthetic test URL reachable from those devices; PC localhost and resized desktop Chrome do not establish actual-device behavior. Record device/browser, scenario, result and any defect using synthetic values only. Obtain needed operator/device access rather than inventing test results. The existing short staff walkthrough can be used for this review.
>
> Update the acceptance checklist with observed or explicitly operator-reported evidence, keeping local harness results distinct from hosted and actual-device results. If an account/device remains unavailable, report exactly what remains open. Fix only defects demonstrated by these checks. Do not add later milestones, AI, Salesforce/accounting integration, payment processes, or unexplained form fields. Keep production permissions, invitations/reset, retention and backup/recovery gates separate from this synthetic milestone. Finish with completed checks, remaining gaps, and the resulting milestone acceptance status.

## 1b. Protect stable material/portion identity before dependencies

> Read current WORKFLOWS.md, DATA_MODEL.md, DELIVERY_PLAN.md, migrations and tests. Inspect save_job in migration 004: editing deletes/recreates child rows, which will be unsafe once sundries, orders, reservations or schedules reference them. Propose then implement a bounded identity-preserving additive migration and matching app behavior, with explicit handling of removal of referenced records and scoped inserts/updates. Preserve existing jobs, PN/DA omitted-vs-null, version/PT409, RLS/grants and audit. Test populated upgrade, same IDs across edits, linked history, stale/restricted/competing writes. Do not alter applied migrations, reset hosted data, or build later features. Incremental module separation and CI typecheck/testing/build are recommended, not a rewrite. Report tests/gaps; stop.

## 2. Automatic reviewed PDF extraction

> Implement milestone 2 only after baseline/stable IDs. Read DECISIONS.md and WORKFLOWS.md. First propose a bounded extraction contract/provider design, including data minimization, private attachment access, provenance, structured validation, costs, credentials, retention, failures and manual fallback. Use mock/synthetic or approved redacted fixtures, never real documents in Git or unapproved external APIs. Staff manually upload Salesforce PDFs. Create reviewable candidate fields/lines with source page, unknowns and ambiguity; distinguish labour from physical material. Authorize and review corrections before persisting jacket; no guess, duplicate or silent overwrite. Preserve manual intake and existing PJ/PO/PN/DA behavior. Test missing fields, retry, failure, correction, multi-portion grouping and direct access. No ordering, automatic ingestion or Salesforce API. Use no live API until design/access accepted; stop at milestone 2.

## 3. Product and supplier database

> Implement reusable product/supplier identity and verified supplier SKU mappings, using confirmed fields/units and provenance. Existing verified match first; present manual lookup/approved external candidates for missing SKUs; only verified matches eligible for automated preparation. Save verified results for reuse, retain or flag uncertain/stale/conflicting data. Bulk catalogue imports deferred. Design and authorize any runtime lookup provider separately; synthetic tests and manual entry first. Test missing SKU subsequently reused, mismatch/variant/unit and failure. Do not integrate ordering yet.

## 4. Sundry suggestions and review

> Implement configurable versioned rules that evaluate reviewed product/portion type/method after jacket creation (e.g. applicable carpet underpad, loose lay adhesive, optional patch/subfloor). Do not invent compatibility or coverage. PM reviews suggestions, enters manual quantity/unit, accepts as a linked requirement or dismisses with reason. Preserve origin, prevent duplicate suggestions/requirements on rerun, respect prior decisions and handle source edits. Demonstrate synthetic examples. Quantity automation and automatic rule learning deferred; no inventory or order execution.

## 5. Inventory allocation and supplier orders

> Build milestone 5 only: verified product/unit stock, attributed atomic transactions and reservations; allocate partial availability and order only remaining uncovered quantities, review package excess without guessed conversions. Reject reserved sales; handle concurrent stock changes, retries and idempotent receipts. Create separate draft orders for each job PO and supplier, with stable line links, quantity/unit/SKU snapshots and explicit status; no cross-job merge or actual submission. Test 100/150 shortage, duplicate/competing allocation, separate POs and manual orders.

## 6. Procurement date planning and dashboard

> Use 21 calendar days before proposed install as default target order-preparation date, allow authorized manual early preparation and missing date/override. Ask about differing product/supplier lead times and clearance, do not invent precedence or automated payment gates. Boss reports deposit/customer approval/final measurements before ordering; confirm who verifies and capture approved readiness signal. Show due, overdue, missing product/sundry, pending review, prepared and ordered; date changes and retries never create duplicate orders or imply approval. No automatic submission, sending or full install calendar. Test synthetic dates and supply-only cases.

## 7. Supplier teaching, playbooks and ordering preparation

> Audit the separate TinyFish POC first; do not assume its contract or credentials. Propose versioned reusable supplier playbooks and teaching method (natural-language, guided demo as feasible). Store approved instructions, required fields/PO, verified portal/contact and playbook review attribution; never credentials. Draft/validate new or changed method before reuse. Implement a bounded, idempotent preparation interface for portal carts (TinyFish or agreed adapter) and email drafts. Use reviewed structured lines; return mismatches, ambiguity and failures; employee manually checks out/sends after review. Record prepared vs submitted separately. No guessing substitutions, unsafe retries, automatic checkout/send or real supplier mutations during synthetic tests. Validate mock portal/email paths, unknown supplier teaching/reuse, discrepancy handoff and manual fallback. Establish external data/credential safeguards, cost and authorization first. Stop before email confirmation monitoring.

## 8. Confirmations and material tracking

> Implement manual recording of submission evidence, supplier confirmations/order number, ETA with estimated/confirmed provenance, backorders, movements and receiving. Avoid conflating procurement, movement and readiness; alternate pickup/direct-to-site routes and prominent partial notes. Idempotent receipts update stock once; verify wrong material/shortage and reserved sales. Confirmation-email ingestion is desired separately; ask which mailbox, read access, cadence, matching, deduplication, review and privacy/retention before implementing. No sensing broad inbox or automatic sends without scope/permission. Demonstrate procurement end-to-end synthetically using manual confirmation first.

## 9. Installation scheduling and readiness

> Build shared calendar, portion events and crew assignments, tentative/confirmed/started/cancelled status and explainable daily attention. Seven-day configurable window proposed. Include material/ETA, crew/site and delivery/acclimation; no invented durations and no notification implied by date change. Ensure warnings clear from source facts, supply-only doesn't require installer, and cancel/start history preserved. No work-order rates yet.

## 10. Work orders

> Implement generator with agreed rate templates, crew overrides, quantities, prep/travel/extras, authorization and immutable issued revisions and print. Use genuine approved rates only in protected environment or labeled synthetic rates for test. Verify calculations/rounding, original and amended totals, approval/audit and historical rate snapshots; no accounting integration or invoice reconciliation.

## 11. Prototype validation and operational trial

> Review DELIVERY_PLAN.md. Demonstrate the procurement-first sequence through reviewed PDF, verified SKU, sundry, allocation, per-job PO, timing, playbook reuse, cart/draft handoff, manual submission evidence, confirmation/receipt; exercise failures and manual fallback. Distinguish synthetic mock vs hosted POC vs actual supplier activity. Validate desktop/tablet/phone. Before any real job, approve permissions, provider access/credentials/data handling, invitation/reset, retention, upload policy, deployment, independent database/PDF backups and restore. A narrower procurement pilot needs approval; broader 2–5 job trial still follows through installation start without requiring paper. Do not claim trial success without real evidence.

## Reusable instruction for each implementation session

> Work on one agreed slice; read current requirements and Git diff first, preserve other work, ask only when unresolved business details materially affect correctness/access. Record assumptions explicitly. Test business risks, migration/security and manual fallback. Report changed files, checks and gaps. Do not deploy paid services, submit real orders, send email, expose credentials/customer data, or change scope silently.
