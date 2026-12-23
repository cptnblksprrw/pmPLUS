# Decisions and open questions

Recorded from discovery on 2026-10-26, with document-review clarifications on 2026-10-27. See the [intake refinement plan](INTAKE_REFINEMENT_PLAN.md) and [milestone 1a verification](MILESTONE_1A.md) for the bounded implementation and remaining hosted checks.

## Confirmed

- Salesforce continues handling sales/leads; the handoff uses exported PDFs. No Salesforce API is available.
- Initial entry is manual, performed by the project owner for 2–5 jobs. AI extraction is out of initial scope.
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
| Same-product portions needing different dates/crews: multiple events versus an explicit split | Milestone 3 scheduling design | Project owner + PM |
| Standard rates, crew overrides, units, rounding and taxes if applicable | Work-order calculations | Owner + PM + bookkeeper |
| Who records each event once trial entry is complete? | Trial start | Owner + PM + warehouse |
| Who can view pay rates and edit inventory/schedules? | Authentication/access design | Owner |
| Exact warning lead times and priority ordering | Attention-list review | PM |
| Who confirms site readiness and acclimation requirements? | Trial start | PM + owner |
| Inventory units, initial counts, conversion needs and leftover condition | Inventory implementation | Project owner + warehouse |
| Hosting, budget, sign-in, retention and recovery approach | Real-data deployment | Project owner + owner |
| Calendar dates vs times, multi-day work, timezone | Schedule implementation | PM |
| Dependency detail needed for rip-out/insurance portions | Multi-portion workflow review | PM |

Open decisions do not prevent synthetic prototyping. Resolve the ones that affect correctness or access before real-data use. Do not invent business rates or regulatory/manufacturer requirements to fill gaps.
