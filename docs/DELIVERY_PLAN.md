# Delivery plan — procurement-first

Updated 2026-12-23. This replaces the original post-intake milestone numbering; milestones 1/1a are preserved. Prioritize intake-to-procurement before full installation management. Stages below are separately reviewable, not authorization to implement all at once. For an explicitly approved continuous Codex batch, [CODEX_EXECUTION.md](CODEX_EXECUTION.md) breaks these stages into resumable tasks; its execution rules preserve stage dependencies and approval gates. A local synthetic implementation result is not hosted/device acceptance or operational approval. Use synthetic data and test providers until external access and real-data safeguards are authorized.

| Stage | Status | Deliverable |
| --- | --- | --- |
| 0 | Architecture approved; local baseline verified, hosted recheck open | Verify current connection and application, review business requirements and existing ADR. |
| 1 | Implemented | Manual shared job jacket, private PDF, staff access and notes. |
| 1a | Implemented; acceptance open | PN/DA, reference search, grouping/unknown guidance; close actual-device checks. |
| 1b | Implemented and verified locally | Stable portion/material identity. |
| 2 | Local synthetic implementation and acceptance complete | Shared, verified PDF intake with multiple independently reviewed jackets. |
| 3 | Planned | Verified product/SKU and supplier database. |
| 4 | Planned | Customizable sundry review. |
| 5 | Planned | Stock allocation and structured supplier orders. |
| 6 | Planned | Order-readiness/date planning and procurement dashboard. |
| 7 | Planned | Supplier playbooks, portal cart and email-draft preparation. |
| 8 | Planned | Confirmation, ETA, movement and receiving. |
| 9 | Planned | Installation scheduling and readiness. |
| 10 | Planned | Work-order generation/revision. |
| 11 | Planned | Controlled operational trial. |

## 0, 1 and 1a — Re-establish baseline

Retain ADR 001's Next.js/TypeScript + Supabase PostgreSQL/Auth/private Storage and Render target. Current code implements 1/1a; do not rebuild it or replay migrations. Historical six SQL/validation checks, two browser flows, typecheck/build and hosted editor/reviewer/restricted-reader checks passed, including conflict handling. User also confirmed retained synthetic job availability after app restart. See MILESTONE_1.md and MILESTONE_1A.md. After the pause, verify connection, login and saved synthetic jacket and repeat tests as appropriate. Actual Samsung tablet and iPhone/Safari checks and session refresh/expiry remain. A free synthetic HTTPS preview is prepared in render.preview.yaml and DEVICE_PREVIEW.md, not deployed; no paid service without approval. Existing production safeguards remain open. Exit: record current baseline and remaining acceptance gaps; fix demonstrated defects only. Do not infer new tests passed.

## 1b — Protect identity before extending

Replace delete/reinsert portion/material save with identity-preserving changes; handle referenced removal explicitly. Preserve version conflict behavior, old payloads, RLS, audit and existing jobs. Use additive migration and synthetic upgrade regression. Split oversized components/routes incrementally as needed; add CI for typecheck/tests/build if feasible (recommended engineering hygiene, not new product scope). Exit: retained IDs, linked history preserved, authorized/stale edits tested; no operational feature added.

## 2 — Automatic PDF intake and reviewed jacket

Keep manual PDF upload and manual entry fallback. Use the revised [PDF intake design](PDF_INTAKE_DESIGN.md) with confirmed shared draft access, multiple jackets per source and server-side storage verification. The approved synthetic batch PDF-02A/B/C/02 is complete locally. The [demo walkthrough](PDF_INTAKE_DEMO.md) covers verification, review, publication and manual fallback. Extract supported customer/job/portion/product/dates/quantity/unit fields into a reviewable draft with source references and unknowns. Preserve originals, validate structured data, flag uncertain/duplicate/mixed labour/material rows and prevent retries from duplicating or overwriting reviewed data. Exit: representative synthetic/redacted approved fixtures including multiple flooring portions, missing SKU/date and ambiguous items yield corrected, persisted jackets. Staff can continue manually if extraction fails. Demonstrate two authorized employees resuming the same draft with stale-edit protection, two independently published jackets from one verified PDF, same-target retry without duplicate jobs, correct source linkage and permissions, and rejections of direct forged verification. External provider access requires separate approval.

## 3 — Products and suppliers

Build reusable product catalogue, supplier profiles and verified supplier SKU mappings. Use existing verified mappings first; when absent, look up via approved source/AI-assisted lookup or staff entry, verify and save validated result with provenance. Do not trust unverified guesses. Bulk supplier catalogue imports deferred. Exit: identify existing SKU; review a missing SKU and reuse on another job; mismatch/variant/unit or unavailable lookup remains explicit and manual flow works. Supplier order method may be unknown initially.

## 4 — Sundries

After jacket creation, evaluate configurable rules by product/category/method; examples underpad for applicable carpet, glue for applicable loose lay, patch/subfloor as optional suggestions. PM can accept, edit quantity/unit manually, dismiss with reason; preserve history, avoid duplicates and include accepted lines in required material. No assumed coverage, automated quantities or invented compatibility. Exit: synthetic job triggers expected suggestions, existing item prevents duplicate, accepted and dismissed decisions persist and reviewed quantity is orderable.

## 5 — Stock allocation and structured internal orders

Implement compatible product/unit stock, receipt/sale/correction and reservations. Reserve available material, order shortfall only (100 available of 150 required -> 50 shortage), allow explicit package/excess review. Separate orders by supplier and individual job PO (no cross-job pooling); store draft line snapshots and multiple orders per job where needed. Exit: atomic partial reservation, sale cannot consume reserved stock, concurrent allocation/duplicate requests safe, uncovered quantities correct and two different job POs stay separate. No external submission.

## 6 — Order timing and readiness

Use default target order preparation date 21 calendar days before proposed install; longer supplier/product lead-time policy and priority rules need discovery. Support manual preparation/override and unknown date, no bypass of readiness. Boss reports deposit, customer approval and final measurements occur before ordering; clarify owner and evidence, don't add payment subsystem. Proposed explicit staff clearance, visible due/overdue/missing data/pending review/ordered queue. Exit: target date derives from proposed install, date changes/retries don't create duplicate orders, unknown/supply-only date and manual early trigger work, no false readiness or automatic submission. Decide automatic preparation scheduling separately.

## 7 — Teach and reuse ordering methods

Review the separate TinyFish POC before choosing integration contract. Store editable, versioned and reviewed supplier playbooks; allow staff to teach unknown methods (natural language/guided demonstration as feasible). Prepare portal cart or order-desk email draft from verified structured order and approved playbook. Hand off discrepancies and allow employee to review and manually checkout/send. Distinguish preparation, submitted and confirmation evidence; retain human/manual fallback. Never auto-submit/send, guess replacements, or blindly retry ambiguous outcomes. Assess secure credentials, access, external data handling, costs and failures before integrations. Exit: demonstrate synthetic/mock portal cart and email draft, new playbook reused for next order, mismatch/failure visible, duplicate attempt controlled and human handoff; no real purchase or email sent in testing.

## 8 — Confirmation and materials

Record actual order/confirmation separately, supplier order number, ETA with provenance, backorders, receipt/movement and discrepancies. Support warehouse, supplier pickup and direct-to-site routes. Receipt increments stock exactly once; preserve shortage notes and unknowns, do not infer readiness. Manual confirmation operates first. Desired email confirmation ingestion requires mailbox choice, access, cadence, matching/deduplication, review and separate approved design. Exit: synthetic confirmation, ETA change, backorder and wrong/partial receipt tracked; duplicate receipt cannot inflate stock. Email automation is not required to demonstrate the first procurement prototype. If later implemented, test unmatched/duplicate and review before changing facts.

**Procurement prototype exit (2–8):** one reviewed multi-portion PDF -> verified product including newly saved SKU -> reviewed sundries -> inventory partial allocation -> scheduled separate PO order -> reusable taught playbook -> prepared portal cart/email draft -> explicit manual submission evidence and manual confirmation/ETA/receiving. Test failure paths and manual fallback. Use synthetic data; no real checkout, automated sending or actual supplier mutations in test. Show useful dashboard and review on devices. Demo value is not real-data readiness.

## 9 — Coordinate dates and readiness

Implement shared calendar, crew assignment, tentative/confirmed dates, readiness and explainable attention list. Preserve portion scheduling. Proposed seven-day attention window configurable; missing material/crew, late/unknown ETA, site and delivery/acclimation visible. Exit: warnings appear/clear from actual facts, cancelled/started events handled, date change doesn't claim notification, supply-only excludes installer checks.

## 10 — Generate and revise work orders

Implement rate templates, crew overrides, quantity-based lines, prep/travel/extras, authorized approval and immutable issued history, print layout. Obtain business rates/calculation examples; use labeled synthetic rates for demos only. Exit: draft, issue and approve extra; show original, changes and current approved total; changing rate template doesn't alter issued history; print and access verified.

## 11 — Controlled operational trial

A narrower procurement pilot may be approved before 9/10; do not infer permission from prototype success. Before real records/services, finalize permission matrix, credentials/provider privacy and costs, invitations/reset/sign-in, retention, controlled upload/scanning, deployment operators and encrypted independent database/PDF backups + recovery drill. Agree who records orders, receipts, schedule and notes. Original trial: project owner enters/checks 2–5 actual jobs and follows through installation starting, with staff able to coordinate without paper; printed installer copies permitted. Supply-only cases don't alone establish install success. Record source checked/missing, order/confirmation/ETA, actual receipt/discrepancies, crew/date/site/delivery, current WO/extra history, installation start and paper reliance. Record staff feedback and blockers; no numerical targets invented.

See DECISIONS.md and BUSINESS_DISCOVERY.md for open questions. Do not let deferred details block isolated synthetic work; resolve correctness, permissions and external-provider risks before live use.
