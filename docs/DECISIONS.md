# Decisions and open questions

Recorded from discovery on 2026-10-26 and document review on 2026-10-27; updated 2026-12-23 following project restart and procurement-first discovery. Later confirmed scope below supersedes earlier exclusions. Prior milestone evidence is preserved. See the [intake refinement plan](INTAKE_REFINEMENT_PLAN.md) and [milestone 1a verification](MILESTONE_1A.md) for the bounded implementation and remaining hosted checks.

## Confirmed

- Salesforce continues handling sales/leads; the handoff uses exported PDFs. No Salesforce API is available.
- Initial October milestone used manual entry by the project owner for 2–5 trial jobs. Manual entry remains a fallback; the December prototype now includes AI-assisted automatic extraction with review (see below).
- Jobs can contain multiple flooring types, dependencies, crews/dates, and supply-only work.
- Job material is reserved and not available for general sale.
- Material status matters; detailed warehouse bins and structured partial quantities can wait. Partial information is held in notes initially.
- Simple inventory products/quantities and add/receive/sell actions suffice initially.
- Everyone needs shared calendar visibility.
- Attention conditions include missing material, ETA beyond installation, unconfirmed crew, site readiness, and delivery/acclimation arrangements.
- Work orders start from job details and adjustable rate defaults; some crews have different rates.
- Owner, PM, and project owner manage/approve work-order adjustments with history.
- Shared notes are the initial communication record. No automated messaging has been authorized as a feature.
- Trial success is paper-independent coordination through installation starting. Printable work orders remain useful.
- The business owner permits use of real business data for this project. This does not imply public repository storage of that data.
- On 2026-10-26 the user approved [ADR 001](ARCHITECTURE_DECISION.md) for milestone 1 implementation: Next.js/TypeScript, Render deployment target, and Supabase PostgreSQL/Auth/private PDF Storage. This does not settle the final staff matrix, costs/hosting policies, retention, or recovery acceptance for real data.
- PJ is usually the same business reference as the PO used for ordering; these references normally begin with `03`. This is descriptive, not a strict format, uniqueness, or equivalence rule.
- DA means design associate: the salesperson.
- Portions should group different products or distinct work scopes. Rooms using the same product can share a portion; carpet and LVT work should be separate. Proposal section headings need not map one-to-one to portions.
- Payment dates and terms are generally outside this project's scope.
- The project owner intends to have both PJ and PN included on future intake PDFs. This is a handoff improvement, not confirmation that every existing PDF includes both.
- On 2026-10-27 the user authorized milestone 1a from INTAKE_REFINEMENT_PLAN.md: optional PN and design associate, existing PJ/PO preservation, reference search, portion guidance, and intake/scheduling unknown grouping. Local checks passed; the user confirmed applying 003/004 and a successful hosted editor smoke test, including immediate stale-edit rejection without changing saved data. On 2026-10-28 the user reported the hosted reviewer/PDF-restricted-reader tests passed and the retained job remained available after the app restart. Actual-device checks remain open. This does not confirm PN semantics, establish the final production role matrix, or authorize later milestones.
- For the remaining device review, the user prefers a hosted HTTPS URL accessible away from home Wi-Fi. A separate free Render synthetic preview is prepared in render.preview.yaml and DEVICE_PREVIEW.md; no hosted service or paid plan has been provisioned by that preparation.

## Confirmed December scope changes (2026-12-23)

- Procurement is relatively high priority and should be developed before full installation scheduling and work orders. The earlier "no AI extraction or automated supplier ordering" trial exclusion is superseded for the procurement-focused prototype; the completed manual slice and its no-AI runtime stay intact until explicitly extended.
- Staff manually upload Salesforce PDF exports; automatically extract job and product information for review/correction. Retain the private original and manual fallback. No automatic email/scanner intake or Salesforce API.
- After PDF-01 review on 2026-12-23, the project owner confirmed: any authorized employee may access and resume unfinished PDF intake drafts; one Salesforce PDF must support multiple separate job jackets; the server must verify the stored PDF before extraction. Do not limit drafts to the uploader or impose one job per document digest. Implement explicit per-jacket review/publication and retry-safe target identity; legitimate multiple jackets are distinct from accidental duplicates. The initial capability mapping, shared source/link schema and verifier design in [PDF_INTAKE_DESIGN.md](PDF_INTAKE_DESIGN.md) are proposed synthetic engineering defaults, not a final production permission/credential policy.
- Build a reusable product database including supplier-specific SKUs. Missing SKU/product information may be looked up or entered manually and retained for future orders after verification. The salesperson sometimes manually writes SKUs; do not assume every PDF has one. Bulk catalogue/price-list imports are a possible later source, backburner for now.
- After jacket creation, before ordering, customizable sundry rules suggest additional material not present on Salesforce PDFs. Underpad for applicable carpet and glue for applicable loose lay are expected examples; patch/subfloor typical additional suggestions. PM reviews/adds/dismisses and enters quantities manually initially. Actual compatibility, formulas and rules can be developed later.
- If matching inventory exists, allocate it to the job; if insufficient, reserve the available amount and order the remainder, accounting for reviewed package requirements. Example confirmed: 100 sq ft stock for 150 sq ft requirement -> allocate 100 and order 50 before packaging adjustments.
- Some suppliers use online portals, others order-desk email. For an unknown method, employees should be able to teach it and retain instructions for future orders; natural language/guided demonstration or a combination as feasible. Keep editable, reviewed playbooks; details of interaction and validation are proposed.
- User has a separate TinyFish POC that fills supplier carts, hands off discrepancies to the employee, and stops before checkout. Repo and exact contract not audited yet. Human approval and manual final checkout/send remain mandatory; no automatic purchase or email sending.
- Keep orders separate by job PO and supplier because each supplier order needs its PO reference. Do not combine different jobs' POs. Existing PJ/PO remains distinct from supplier order number.
- Initial target order date defaults to three weeks (21 calendar days) before proposed installation; some products require longer. Allow manual early preparation. Detailed lead-time exceptions and automated preparation/check scheduling need design; no automatic submission.
- Boss reports deposit, customer approval and final measurements happen before ordering. This is a business prerequisite, not yet a specific app policy or payment subsystem. Confirm who checks clearance, evidence, exceptions and whether simple staff readiness is sufficient. Don't infer readiness from a PDF or date.
- Incoming order-confirmation emails should eventually provide supplier order numbers, ETA/backorder updates. Mailbox, access, cadence, matching, review and duplicate handling remain open. Manual capture first; no broad inbox monitoring or sending is authorized.
- Original broader trial goal (2–5 jobs to installation start, paper unnecessary for coordination) remains. A narrower procurement prototype/pilot can be evaluated first, without silently authorizing real business data/provider access. Retain existing operational gates.
- Documentation change only: no post-1a functionality implemented, no live Supabase verification, no external-provider or paid-service decisions made.

## Proposed defaults — validate during design/trial

Implementation baseline for synthetic milestone 1: explicit workspace-wide capabilities for editor/reviewer/restricted/disabled synthetic staff. All data writes use checked SQL RPCs; server requests use user-JWT RLS. This is a development permission baseline, not the final business role matrix. See [setup](SETUP.md) and [verification](MILESTONE_1.md).

- Browser application with shared server persistence and named staff accounts.
- Job portions, separate material facts, transaction-based stock changes, and immutable issued work-order revisions.
- Seven-day attention window, configurable; unresolved dates allowed with warnings.
- Tentative/confirmed/started/cancelled schedule states.
- ETA explicitly labeled estimated versus supplier-confirmed.
- Staff-only application initially; print/share workflows before external portals.
- Working assumption from the user's qualified explanation: PN is a proposal reference distinct from PJ/PO, and both originate in Salesforce. Keep them separate without assuming their relationship is verified or adding API access.
- Milestone 1a implements separate nullable PN and design-associate text fields without enforcing the assumed PN/PJ relationship or inferring historical values. The SQL upgrade must be applied before using the new app with a hosted project.
- Keep payment tracking and payment-derived order/install gates out of the refinement. QBO and Produced on Date remain unexplained source labels, not new fields or requirements.

## Open decisions

| Question | Needed by | Suggested owner |
| --- | --- | --- |
| Confirm PN/PJ semantics against a future intake PDF containing both; review the proposed nullable fields and source-check procedure | Intake refinement acceptance; does not block synthetic work | Project owner + sales |
| QBO, Produced on Date, Special Price, and operational use of approval/PST-exemption marks | Only if later proposed for inclusion; not a current blocker | Project owner + relevant staff |
| Same-product portions needing different dates/crews: multiple events versus an explicit split | Milestone 9 scheduling design | Project owner + PM |
| Standard rates, crew overrides, units, rounding and taxes if applicable | Work-order calculations | Owner + PM + bookkeeper |
| Who records each event once trial entry is complete? | Trial start | Owner + PM + warehouse |
| Who can view pay rates and edit inventory/schedules? | Authentication/access design | Owner |
| Exact warning lead times and priority ordering | Attention-list review | PM |
| Who confirms site readiness and acclimation requirements? | Trial start | PM + owner |
| Inventory units, initial counts, conversion needs and leftover condition | Inventory implementation | Project owner + warehouse |
| Hosting, budget, sign-in, retention and recovery approach | Real-data deployment | Project owner + owner |
| Calendar dates vs times, multi-day work, timezone | Schedule implementation | PM |
| Dependency detail needed for rip-out/insurance portions | Multi-portion workflow review | PM |
| Which Salesforce PDF fields, layouts, source references, review and error cases? Extraction provider, cost, privacy/retention, credentials and allowed redacted examples? | Milestone 2 before provider integration/real data | Project owner + sales + owner |
| Which real staff capabilities allow draft editing/review, how do staff intentionally split shared source rows/quantities, and what retention and production verifier policy are appropriate? Shared authorized access, multiple distinct jobs per PDF and verified upload before extraction are confirmed. | Confirm production policy before live use; the synthetic prototype uses the bounded defaults in [PDF intake design](PDF_INTAKE_DESIGN.md) | Project owner + sales + owner |
| How to verify SKU, variant, unit/package and supplier-specific matches; who maintains corrections and what sources are allowed? | Milestone 3 | Project owner + sales/PM |
| Which sundry rules are required vs optional, exceptions, compatibility and later coverage calculations? | Milestone 4 | PM + owner |
| Partial stock/package quantities, returns and leftovers; who records reservations/receipts? | Milestones 5/8 | Warehouse + owner |
| Who confirms commercial clearance and exceptions; what signal/evidence is required? | Milestone 6 | Owner + PM |
| Longer product/supplier lead times, precedence, business-day handling, due queue and unattended preparation cadence? | Milestone 6 | Owner + PM |
| Which suppliers/order methods, required fields, teaching UX, portal credential handling, allowed runner access and TinyFish repo/contract? | Milestone 7 | Project owner + owner |
| Which mailbox for confirmations, read-only access, cadence, matching, review, deduplication and privacy policy? | Milestone 8 / future email enhancement | Owner + project owner |
| Who may verify products, approve playbooks, prepare/submission-record, edit inventory or review confirmations? | Before corresponding capabilities/real trial | Owner |
| How to handle schedule/reservations/order revisions on change/cancellation and supplier failures? | Before affected workflow | Owner + PM + warehouse |

See [BUSINESS_DISCOVERY.md](BUSINESS_DISCOVERY.md) for a practical interview agenda. Open decisions do not prevent synthetic prototyping. Resolve the ones that affect correctness or access before real-data use. Do not invent business rates or regulatory/manufacturer requirements to fill gaps.
