# Conceptual data model

Updated 2026-12-23. This describes planned relationships and invariants, not an approved new database schema. Existing migrations 001–005 and source code remain authoritative for implemented features (005 verified locally; hosted rollout separately approved). Add only what the current milestone needs.

| Entity | Purpose and relationships |
| --- | --- |
| Staff | Named identity, active state and server-enforced capabilities (implemented preliminary baseline). |
| Job | Customer/site, external PJ/PO, nullable PN/design associate, scope, attachments and notes (implemented). Proposed dates and order-readiness signal distinct from submission. |
| Job portion | Product/distinct work-scope grouping, rooms, dependencies, proposed date, supply-only flag; belongs to job (implemented). |
| Intake source / extraction attempt | Immutable private original PDF, server-verified key/size/digest, source version, extraction status and bounded candidate facts/rows with uncertainty and page provenance. Retry-safe; no extraction before verification. |
| Jacket intake target / publication link | One source can feed several independently reviewed targets. Shared authorized draft access, target UUID, revision, selected/corrected/excluded values, actor/time, conflict handling. Explicit target-to-job publication is unique and idempotent; each published job links to the verified original, with distinct job/portion/material IDs. Preserve legacy manual attachments and their object-key uniqueness. |
| Product | Stable identity, manufacturer/collection/description, variant/colour, flooring type and installation method when known. |
| Supplier / supplier product | Supplier identity, method, verified contact/portal; product-supplier mapping with SKU, variant/unit, package coverage when verified, source, verification state and time. Candidate identifiers are explicitly unverified. |
| Material requirement | Existing portion material line (product/supplier/variation/quantity/unit text). Evolve to link verified catalogue identity, preserve original data and extracted/manual/sundry origin. Required is distinct from purchased/received. |
| Sundry rule / version | Configurable condition (category, product or method), suggestion, reason, optional defaults, active/version/reviewer. Manual quantities initially; calculation policy deferred. |
| Sundry suggestion / review | Job/portion, source material/rule version, status/reason, quantity/unit, reviewer/time, accepted requirement link. No duplication or silent overwrites. |
| Reservation / allocation | Product quantity allocated to job/requirement; state/location determines warehouse availability. Outstanding purchase quantity excludes compatible allocated and already covered quantities. |
| Stock transaction | Receipt, sale/removal, correction; verified product, quantity/unit, reason, optional job/receipt link and idempotency identity. |
| Supplier order / line | Draft or submitted batch for one supplier and one job PO, target/actual dates, delivery/pickup details, separate supplier confirmation reference, status. Lines link to uncovered requirements; snapshot SKU, quantity and unit at submission. |
| Playbook / version | Supplier-specific portal/email/manual procedure, required fields and instructions, validation/approval/version history. No credentials; protected configuration separate. |
| Preparation attempt | Order and reviewed order version, playbook version, idempotency key, runner status, timestamps, discrepancies, safe cart/draft handoff reference and employee submission evidence. Prepared is not submitted. |
| Confirmation / ETA update | Supplier order number, confirmation source/identity, timestamp, estimated or confirmed ETA, backorder/discrepancy and review/matching state; manual first, email ingestion later. |
| Material event | Attributed order/movement/status update, location/discrepancy notes linked to requirement/order line; location/readiness distinct from purchase status. |
| Crew | Installer/crew identity and contact reference; skill detail and rate overrides later. |
| Schedule event | Portion/date/time or all-day range, crew, tentative/confirmed/started/cancelled. |
| Readiness check | Material, crew, site, delivery/acclimation; unknown/needs-attention/confirmed/not-applicable, actor/time; distinct from order readiness. |
| Rate template | Effective rate, unit/basis, work type, optional crew override. |
| Work order / revision / line | Scope/rate snapshots, quantities, extras, approved totals, issue/approval attribution. |
| Note / attachment / audit event | Implemented job-linked notes, private PDF metadata, actor/time/action and before/after values as applicable. Extend attribution to later actions. |
| Attention item | Prefer deriving from current records/dates; reason and source, avoid stale duplicates. Procurement due/action items first; installation readiness later. |

## Implemented intake refinement

Migration 003 adds nullable proposal_reference (PN, up to 160 characters) and design_associate (salesperson snapshot, up to 300). po_reference retains PJ/PO values and label. References remain text with leading zeros, no strict prefix, uniqueness or equality rule. PN semantics provisional. Old payloads omitting the new keys preserve values; explicit null/blank clears them. Audit after-data retains effective fields.

Existing portion name/scope fields group product/work and rooms. No separate room, priced quote-line, payment or checklist feature exists. See MILESTONE_1A.md.

## Stable identity prerequisite

Migration 004's save_job deletes/recreates portions, cascading to material rows on edit. This is unsafe once review, sundry, order, reservation, schedule or work-order records depend on them. The [milestone 1b design](STABLE_IDENTITY.md) preserves UUIDs and ownership on edit and rejects deletion of referenced rows, with an additive migration and a populated-upgrade regression. Future records that need to retain a portion or material must use restrictive foreign keys.

## Invariants

- Stable IDs; external PJ/PO and PN stored as text, not globally unique. Supplier confirmation number and supplier SKU are distinct identities.
- Extraction is reviewed before promotion; validate structured input, retain provenance and avoid duplicate jobs/lines or overwriting reviewed edits.
- Verify supplier SKU, product/variant and units before automated preparation; guesses are candidates, not verified facts.
- Accepted sundries have review, source/version and manual quantity/unit initially; do not create duplicate requirements.
- Explicit units and decimal-safe quantities/money; no invented conversion, coverage or package sizes. Available warehouse stock excludes inbound/onsite/removed stock.
- Reservations atomic, cannot create stock; sale cannot consume reserved quantity. Partial availability allocates compatible stock and orders the shortage; packaging excess visible. Retry cannot double-receive or double-order.
- Keep supplier orders separate per job PO. Distinguish required, allocated, outstanding, prepared, submitted, confirmed and received. Historical submitted order lines preserved.
- Default target preparation date is 21 calendar days before known proposed installation; allow manual early preparation and explicit override/readiness. Date changes don't imply ordering/approval.
- Approved playbook versions only; cart/draft preparation never equals submission. No automated checkout/sending. Ambiguous attempts and duplicate events need reconciliation.
- Unknown readiness/ETA and partial material gaps visible; no invented completion. Portions can have separate schedules/crews. Preserve work-order rate/scope history.
- Stale form versions raise explicit PT409 / HTTP 409; competing edits never silently overwrite each other or double-spend inventory.
- Private PDF and provider data require current authorized access, including direct downloads. Minimize outside-service payloads; credentials outside playbooks, logs and Git.

## Proposed access baseline

All staff can view calendar. Owner, PM and project owner manage/approve work-order changes. Exact access to product verification, playbook changes, ordering/submission recording, inventory, confirmation emails, PDF/rates and scheduling needs agreement. Enforce at server/database—not just UI. External installer accounts deferred.
