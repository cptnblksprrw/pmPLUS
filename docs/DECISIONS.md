# Decisions and open questions

Recorded from discovery on 2026-10-26.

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

## Proposed defaults — validate during design/trial

Implementation baseline for synthetic milestone 1: explicit workspace-wide capabilities for editor/reviewer/restricted/disabled synthetic staff. All data writes use checked SQL RPCs; server requests use user-JWT RLS. This is a development permission baseline, not the final business role matrix. See [setup](SETUP.md) and [verification](MILESTONE_1.md).

- Browser application with shared server persistence and named staff accounts.
- Job portions, separate material facts, transaction-based stock changes, and immutable issued work-order revisions.
- Seven-day attention window, configurable; unresolved dates allowed with warnings.
- Tentative/confirmed/started/cancelled schedule states.
- ETA explicitly labeled estimated versus supplier-confirmed.
- Staff-only application initially; print/share workflows before external portals.

## Open decisions

| Question | Needed by | Suggested owner |
| --- | --- | --- |
| Representative PDF fields and missing-data rules | Intake implementation | Project owner + sales |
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
