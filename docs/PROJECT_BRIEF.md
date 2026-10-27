# Project brief

## Business problem

Job information is split between paper jackets, staging sheets, a whiteboard, Salesforce, email, calls, and texts. Staff repeatedly ask whether products were ordered or received, whether someone contacted a customer or supplier, and whether a job is ready. The owner carries ordering and management responsibilities; the PM handles scheduling and warranty pressure. The application should make current facts visible across people and reduce repeated coordination.

The team includes four salespeople, two warehouse workers, an office admin, a bookkeeper, the owner, a PM, and the project owner assisting with production. Access and editing responsibilities beyond work orders still need refinement.

## Confirmed trial scope

1. Attach a Salesforce PDF and manually create a job jacket with customer information, PO reference, scope, products, quantities, and dates.
2. Support multiple flooring types and independently scheduled portions within one job, plus supply-only jobs.
3. Track product ordering and movement through supplier, warehouse, installer, and jobsite; maintain editable ETAs with their provenance.
4. Reserve job material so it cannot be sold as available stock.
5. Provide a simple product inventory with quantities and actions for adding stock and selling/removing stock.
6. Generate editable, printable work orders with standard rates, crew adjustments, prep, travel, extras, and attributed change history.
7. Provide a shared calendar and a daily attention list explaining unresolved readiness conditions.
8. Keep shared notes on the job.

## Trial boundaries

The project owner enters 2–5 actual jobs and checks them against their source PDFs. The owner, PM, and project owner can manage and approve work-order changes. Installation starting is the trial endpoint. Supply-only handling is in product scope but cannot alone demonstrate the installation success criterion.

Supported devices: Windows laptops, Samsung tablets, and iPhones using a responsive browser application. Customer and installer portals are not required for the first trial.

## Deferred

Salesforce APIs (not available), automated PDF extraction, supplier integrations or automatic ordering, email ingestion, automatic texts, QuickBooks integration, CompanyCam integration, warranty/go-back workflows, detailed warehouse bins, structured partial movements, and full installer invoice reconciliation. Record agreed extras so the bookkeeper can understand changes; do not claim accounting automation.

## Outcome

For each trial job, staff can locate the current material state, schedule, readiness issues, notes, and current work order without a paper jacket or verbal handoff being required. Calls and conversations can still happen; their relevant outcomes must be entered manually.
