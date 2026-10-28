# Delivery plan

This is an initial proposed build sequence, not an instruction to implement the whole application in one pass.

## 0 — Resolve foundations

Choose a small, maintainable web stack and record the decision with operating cost, deployment, shared database, sign-in, file storage, backups/recovery, and portability. Define staff access. Obtain one redacted representative PDF and the rate sheet outside source control. Confirm units and work-order calculation examples. Exit: documented architecture and a runnable skeleton with a synthetic job, plus an agreed approach for real-data trial access.

## 1 — Complete one job jacket

Implement authenticated shared persistence, PDF attachment, manual entry, portions, material requirements, and attributed notes. Exit: create a synthetic multi-flooring job, reopen it on another device/account, and see persisted details and the private PDF. Missing information stays visible. No AI extraction.

Implementation and local synthetic checks are recorded in [MILESTONE_1.md](MILESTONE_1.md); hosted migration, named staff setup, and hosted multi-account/device review remain exit checks. Follow [SETUP.md](SETUP.md). Do not infer real-data readiness from the local checks.

## 1a — Refine intake from the document review

Follow [INTAKE_REFINEMENT_PLAN.md](INTAKE_REFINEMENT_PLAN.md). Preserve existing PJ/PO references, add optional PN and design associate, clarify product/work-based portions and manual source checks, and distinguish intake unknowns from proposed scheduling information. Use an additive migration and synthetic data. Exit: an existing jacket survives the upgrade; a new jacket preserves leading-zero references, both optional fields, grouped rooms/materials, and visible unknowns across two authorized users; reference search and denied PDF access still work. Detailed tests and rollout order are in the plan.

Authorized and implemented on 2026-10-27; local upgrade, persistence/access, browser and build checks passed. See [MILESTONE_1A.md](MILESTONE_1A.md). The user confirmed 003/004 applied and a successful hosted editor run including the corrected conflict and unchanged-data check, then reported the hosted reviewer and PDF-restricted-reader checks passed on 2026-10-28. The separate retained-job/app-restart case, actual-device and real-data operational gates remain. This does not settle PN semantics, unexplained paper labels, final staff access, or real-data readiness, or authorize later milestones.

## 2 — Follow materials and stock

Implement manual order records, ETA source, movement/status history, discrepancy notes, basic product stock and reservation actions. Exit: receive a product once, reserve it to a job, sell available stock, and verify reserved stock is protected. Verify duplicate requests and competing updates. Demonstrate direct-to-site and supplier-pickup routes.

## 3 — Coordinate dates and readiness

Implement the shared calendar, crew assignment, tentative/confirmed dates, readiness checks, and explainable attention list. Exit: an installation in seven days with missing product/crew appears; an ETA after installation is flagged; resolving source facts updates the list; a date change does not claim anyone was contacted. Validate supply-only handling.

## 4 — Generate and revise work orders

Implement rate templates, crew overrides, quantity-based lines, extras, authorized approval/history, and print layout. Exit: create a draft, issue it, add approved prep/travel, and display original amount plus changes and current total. Verify a later rate-template edit leaves issued history unchanged. Check print output on realistic pages.

## 5 — Run the 2–5 job trial

The project owner enters each PDF and validates it. Agree with the owner and PM who records orders, receipts, schedule updates, and notes during the trial. Give them real job tasks to perform. Follow each job through installation starting. Record blockers and usability observations before broadening scope.

## Trial record per job

- Source information checked; missing fields listed.
- Order and ETA entered, with estimated/confirmed distinction.
- Actual receiving/movement updates recorded, with discrepancy notes if needed.
- Crew/date/site/delivery conditions visible and unresolved items explained.
- Current work order available; any extras have attributed history.
- Installation start recorded; whether paper was required and why.

Primary pass criterion: installation starts on trial jobs without paper being necessary for coordination. Optional printed installer copies do not fail the trial. Record duplicate calls, missing updates, time needed to find material information, and staff feedback as learning measures; no numerical targets have been agreed.

## Validation focus

Use synthetic end-to-end cases before real records: multi-portion install, supply-only pickup, wrong product received, partial delivery note, late ETA, direct delivery, reserved inventory sale attempt, crew conflict, extra pay revision, and simultaneous stock edits. Exercise desktop, tablet, and phone layouts. Confirm persistent multiuser changes and attachment/rate permissions. A polished static demo alone is not trial-ready.
