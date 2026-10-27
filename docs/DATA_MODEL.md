# Conceptual data model

This describes relationships and invariants, not an approved database schema or selected technology.

| Entity | Purpose and relationships |
| --- | --- |
| User | Named staff identity, access permissions, active state |
| Job | Customer/site snapshot, external PO/reference, PDF attachments, overall notes |
| Job portion | Flooring/room/scope grouping; belongs to job; supports distinct dependencies and dates |
| Product | Supplier/manufacturer identifiers, description, variation, explicit stock unit |
| Material requirement | Product, required quantity/unit, job portion, procurement and readiness facts |
| Supplier order / line | Manual order record; lines link to requirements; supplier, PO, dates, ETA source |
| Material event | Attributed order/movement/status update and discrepancy notes linked to a requirement/order line |
| Stock transaction | Receipt, sale/removal, or correction; product, quantity/unit, reason and optional job/receipt link |
| Reservation | Product quantity allocated to job/portion; state/location determines warehouse availability |
| Crew | Installer/crew identity and contact reference; rate overrides and skill detail can follow later |
| Schedule event | Job portion, date/time or all-day range, crew, tentative/confirmed/started/cancelled state |
| Readiness check | Material, crew, site, delivery/acclimation; unknown/needs-attention/confirmed/not-applicable, actor/time |
| Rate template | Effective default rate, unit/basis, work type, optional crew override |
| Work order / revision / line | Scope and rate snapshots, quantities, extras, approved totals, issue/approval attribution |
| Note | Job-linked text, author/time; optionally linked to portion/order |
| Audit event | Actor/time, entity, action, prior/new values and reason where appropriate |
| Attention item | Prefer derived from current records and dates; exposes reason and source, avoids stale duplicate tasks |

## Invariants to validate in implementation

- Stable internal IDs; external PO references need not be globally unique.
- All quantities carry units; currency is explicit, and money uses decimal-safe arithmetic.
- Warehouse availability never includes inbound, onsite, or already removed quantities.
- Reservation cannot create stock; a sale cannot consume reserved units.
- A recorded receipt can affect on-hand only once, including after retries.
- Unknown readiness and missing ETAs remain visible; notes about partial quantities do not silently establish completeness.
- Multi-portion jobs can have distinct schedules and crews.
- Existing work-order revisions retain historical rates, scope, and totals.
- Competing edits cannot silently overwrite each other or double-spend inventory.
- Private attachments require authenticated, authorized access, including direct download requests.

## Proposed access baseline

All staff can view the calendar. Work-order management is limited to the owner, PM, and project owner. Exact job, inventory, rates, and attachment viewing/editing permissions for sales, warehouse, admin, and bookkeeper remain open. External installer access is deferred. Implement access checks on the server, not just hidden interface controls.
