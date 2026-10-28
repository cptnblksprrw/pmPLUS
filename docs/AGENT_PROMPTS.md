# Starter prompts for AI building agents

Use these sequentially in an agent with access to this repository. Review each result before moving on. The repository documents provide the business context; do not paste real customer PDFs or rate sheets into public issues.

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

> Read AGENTS.md, docs/AGENT_PROMPTS.md (including all of 2a), INTAKE_REFINEMENT_PLAN.md, MILESTONE_1A.md, SETUP.md, DELIVERY_PLAN.md, and the current Git diff. Milestone 1a is implemented; migrations 001–004 are operator-confirmed applied. Six SQL/validation checks, two Chrome browser workflows, type checking/build, and the operator-run hosted editor smoke test passed. On 2026-10-28 the user also reported the hosted reviewer and PDF-restricted-reader checks passed. Do not rerun migrations, recreate the test accounts, or rebuild the intake features.
>
> Finish only the outstanding acceptance checks. Retain a synthetic job URL, restart the app without resetting Supabase, and reopen that same jacket as the existing authorized reviewer; verify PJ/PO, PN, design associate, portions, explicit material quantities/units, unknowns, notes and the private PDF. The hosted reviewer edit-denial and restricted reader app/direct-Storage checks have already passed as reported by the user; repeat them only when a relevant change or failure justifies regression checking. The interactive `npm.cmd run "verify:hosted"` creates a fresh jacket, so it does not establish the separate retained-job/app-restart case. Keep credentials private and report any remaining unavailable access honestly.
>
> Exercise sign-in, manual intake/save, reference search, refresh/reopen, visible unknowns, attributed notes, and synthetic PDF upload/download on an actual Samsung tablet and iPhone/Safari. Use a synthetic test URL reachable from those devices; PC localhost and resized desktop Chrome do not establish actual-device behavior. Record device/browser, scenario, result and any defect using synthetic values only. Obtain needed operator/device access rather than inventing test results. The existing short staff walkthrough can be used for this review.
>
> Update the acceptance checklist with observed or explicitly operator-reported evidence, keeping local harness results distinct from hosted and actual-device results. If an account/device remains unavailable, report exactly what remains open. Fix only defects demonstrated by these checks. Do not add later milestones, AI, Salesforce/accounting integration, payment processes, or unexplained form fields. Keep production permissions, invitations/reset, retention and backup/recovery gates separate from this synthetic milestone. Finish with completed checks, remaining gaps, and the resulting milestone acceptance status.

## 3. Track materials and inventory

> Read docs/WORKFLOWS.md and docs/DATA_MODEL.md. Implement milestone 2 only. Keep procurement, location, readiness, and warehouse availability distinct. Handle alternate delivery routes, reservations, explicit units, attributed stock transactions, duplicate requests, and concurrent changes. Partial movements remain prominent notes and must not imply full readiness. Verify that receiving cannot double-count stock and sales cannot consume reserved stock. Do not add warehouse bins or supplier integrations.

## 4. Build the PM's daily workspace

> Implement milestone 3: a shared calendar and explainable daily attention list linked to job portions. Treat the seven-day warning window as a proposed configurable default. Include missing material, ETA conflicts, unknown or overdue ETAs, crew confirmation, site readiness, and delivery/acclimation. Allow tentative dates with warnings. Do not infer that changing a date means anyone was notified. Verify warnings appear and clear from source data, cancelled/started work is handled, and supply-only work does not require an installer.

## 5. Generate work orders with traceable extras

> Implement milestone 4 using the provided rate sheet when available; otherwise use clearly marked synthetic rates. Support crew adjustments, prep/travel/extras, authorized approval, immutable issued versions, and print layout. Show original issued total, approved changes, and current approved total. Preserve historical values when templates change. Verify calculations and authorization with meaningful tests. Do not build accounting integration or claim to reconcile installer invoices.

## 6. Prepare a trial and assess readiness

> Review the implemented system against docs/DELIVERY_PLAN.md. Run the synthetic cases and inspect desktop, tablet, phone, and print workflows. Identify any blocker to using 2–5 real jobs, including data persistence, permissions, recovery, and confusing handoffs. Produce a concise trial guide for the project owner, owner, PM, and warehouse, plus an honest pass/fail record. Do not declare the trial successful until real installation starts have been observed and paper reliance has been recorded.

## Reusable instruction for each implementation session

> Work on one agreed slice. Read existing code and repository instructions first. Make routine reversible implementation choices yourself. Ask only when an unresolved business rule materially affects the result; otherwise record a clearly labeled assumption. Do not add features beyond the trial scope. Finish the slice, verify the important behavior, and explain how a staff member can review it.
