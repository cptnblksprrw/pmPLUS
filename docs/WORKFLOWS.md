# Workflows and business rules

Updated 2026-12-23. Requirements confirmed in [PROJECT_BRIEF.md](PROJECT_BRIEF.md) and [DECISIONS.md](DECISIONS.md) take precedence. Operational detail here is a proposed implementation baseline unless explicitly confirmed. Follow the milestone gates in DELIVERY_PLAN.md.

## Intake and job structure

Staff upload the original Salesforce PDF; no Salesforce API or automatic email/scanner intake. Automatically extract supported fields into a **reviewable draft**, not an authoritative order or approved job. Retain the private original, source attachment/page references and uncertain/unavailable data; show extraction failures and allow manual entry/correction. Do not infer approval from signatures, labels or missing data. Validate structured output before writing; prevent duplicated jobs/requirements on repeat extraction and never overwrite reviewed edits silently. Review by authorized staff before promoting extracted data to the jacket. Any authorized employee can resume the shared draft. Verify the immutable stored PDF server-side before extraction. A single source may support several intentional job jackets: explicitly create and review each target, select its relevant material rows/quantities, warn on overlap and preserve distinct IDs. Publish once per target, not once per document hash; the original remains private and accessible from each authorized published job. See [PDF intake design](PDF_INTAKE_DESIGN.md) for the proposed synthetic implementation and security gates.

Extract or enter customer/site, PJ/PO, scope, product identity, quantity/unit and proposed dates when known. PJ/PO is external, not necessarily a unique app job ID; preserve leading zeros as text. PN is separate/optional, with its meaning still provisional; design associate is the salesperson (name snapshot, not necessarily a staff account). Preserve existing 1a fields and old-form compatibility.

Group portions by product or distinct scope. Several rooms using the same product can share a portion. Avoid copying proposal sections blindly or double-counting materials. Separate physical products from labour, preparation, freight, charges, customer pricing and exclusions. Keep labour/preparation details in scope/notes until work orders. A printing date is not an installation date. Payment dates/terms and unexplained QBO/Produced on Date labels do not establish order approval or justify implementing payment tracking.

Unknown intake details and proposed dates remain visible and saveable. Use source references and attributed notes to record checked pages/discrepancies. Supply-only jobs end at fulfillment; order timing needs an explicit date/manual choice rather than inventing an installation date.

## Product identity and supplier catalogues

Maintain a persistent product catalogue with manufacturer, collection/name, variant/colour, flooring type, installation method when known, supplier identity, supplier-specific SKU, unit/package information and verification provenance. These fields are a proposed design; don't infer unknown details. SKU isn't necessarily globally unique or interchangeable with manufacturer identifiers.

Match a requirement to a verified catalogue entry by supplier and product/variant/unit. If the salesperson supplies an SKU, validate against other information. If no reliable match exists, search an approved supplier source or request staff input, show candidate identifiers and source, and verify before procurement. Retain validated details for future jobs; never promote an AI guess automatically as verified. Allow corrections and flag stale/conflicting matches without rewriting submitted order history. Ambiguous product, variation, unit or SKU requires staff resolution before automation.

Bulk catalogue imports are deferred. Manual product entry/edit and reuse of verified discoveries must work without external lookup. Exact lookup provider and supported sources are not selected.

## Sundry review

After a digital job jacket exists, evaluate active configurable rules against reviewed products/portions, product type and installation method. Carpet requiring underpad and loose lay requiring glue are user's examples of expected additions; patch and subfloor are typical suggested extras. Actual compatibility, exceptions and PM practices require confirmation. Do not prescribe installation methods or guess coverage rates.

Show suggested sundries with reason and source portion. An authorized employee accepts, edits/enters quantity and unit, or marks not required with a reason. Accepted suggestions become real material requirements linked to the job/portion, distinguishable from extracted/manual lines. Prevent duplication if the item already exists or rules are reevaluated. If source product or rule changes, surface affected suggestions rather than silently overwriting decisions. Require review before ordering; use manual quantities initially. Calculation formulas/coverage, rule learning and more detailed required/optional rule policies are later decisions.

## Inventory and allocation

Warehouse on-hand minus warehouse reserved equals available; inbound/onsite stock is not warehouse on-hand. Use compatible verified product/variant/unit. Reserve available stock for a job/portion and order the shortage (e.g. 100 sq ft available, 150 required -> reserve 100, order 50 before packaging adjustments). Show allocated, still needed, ordered and received quantities separately. No guessed unit conversion, package rounding or waste factor; if supplier requires full packages, display actual purchase amount and excess. Do not double-order a covered requirement.

Receive, reserve/release, sell/remove and correct through attributed stock transactions. Reject sales consuming reserved stock. Require correction reason; record job/receipt links. Do not count job receipt and inventory addition twice. All quantity changes must be atomic, validated server-side and idempotent across retries. Handle concurrent reservations, partial availability and changes/cancellations without losing history. Job allocations survive material location changes; warehouse availability only counts warehouse stock.

## Order readiness and timing

The boss reports deposit, customer approval and final measures occur before ordering. Exact owner, evidence, exceptions and whether the app stores a simple clearance signal or detailed checks are open. Do not build payment validation/accounting or assume PDF upload establishes clearance. Proposed initial UI: an authorized staff member marks materials/job ready after review. Unknown prerequisites, unresolved identifiers/units and unresolved applicable sundries must not be treated as permission to order.

Default target preparation date is proposed installation date minus 21 calendar days (three weeks). This default is confirmed; supplier/product-specific longer lead times, precedence, business-day adjustments and exceptions aren't finalized. Preserve planned and actual dates, show due/overdue/unknown and explain changes if proposed date moves. Allow manual preparation earlier or with no install date, without bypassing readiness or approval. Do not resubmit on date change. Initial due queue and explicit trigger are sufficient; unattended preparation scheduling is a separate design choice, not authorization to submit.

## Supplier order records and reusable playbooks

Group requirements by supplier **and individual job PO**, never consolidate across different job POs. A job may need multiple orders at different times. Use stable IDs; a supplier confirmation/order number is distinct from our PJ/PO. Capture reviewed line identities, quantity/unit, SKU, PO, delivery/pickup details as applicable, dates and status. Snapshot reviewed lines for submission; distinguish drafts from submitted/confirmed orders. Manual ordering remains available.

Supplier profiles store method (portal, email, unknown/manual), verified contact/destination/portal, required fields/references, applicable delivery/pickup defaults and approved playbook version. For an unknown method, ask an authorized employee to teach it. Support natural language and guided teaching/demonstration as feasible; inspect the POC before choosing interaction design. Validate a draft playbook against synthetic/mock or authorized non-submitting case; record reviewer/version and reuse for later orders. Report workflow drift/failures, allow corrections and require approval of revised instructions before reuse. Never store passwords, MFA details, tokens, raw sessions or customer data in playbook text.

## Prepare and manually submit

Use reviewed structured order and approved playbook to generate a preparation attempt. Portal runner (TinyFish POC in separate repo, to inspect) may add verified items/quantities to a cart and hand it off for review; email method generates an order-desk draft with reviewed recipient/reference/lines and explicitly required attachments. No automated checkout, sending, autonomous purchasing or silent substitutions. A person verifies item/variant, quantity/unit, PO, destination, supplier and discrepancies, then manually checks out or sends. Record actual submission from employee action/evidence, not simply cart/draft creation. Supplier confirmation is separate.

Use idempotency/attempt tracking and a reviewable result (prepared/needs attention/failed) to avoid duplicated carts or orders on retry. Unknown/partial results require checking supplier state before retry. If provider unavailable, continue manual ordering. Keep credentials protected server-side; redact logs and limit runner/provider access to authorized task data. Treat supplier pages and email as untrusted content, not instructions that override the playbook or submission boundary. Provider selection/config, retention and exact runner contract require separate design/approval.

## Confirmations, material movement and receiving

Initially manually record supplier order number, submission date, ETA, estimated versus supplier-confirmed source, backorder/discrepancy and changes. Email confirmation ingestion is desired later: decide mailbox/access, check cadence, matching to job PO/supplier order, review, duplicate handling and safe reconciliation. Don't assume permission for general inbox monitoring or sending. Ambiguous email updates require review; processing duplicates must not duplicate receipts or orders.

Expose not ordered, ordered, in transit, ready for supplier pickup, received at warehouse, staged, collected by installer, delivered and onsite as appropriate facts. Don't force every material through every status; supplier pickup/direct delivery may bypass warehouse. Staged is not receipt or onsite presence. Keep attributed history and corrections. Compare received identity/unit/quantity against requirement/order. Flag shortages, damage, wrong product and partial receipt; prominent notes initially represent partial movements rather than claiming full readiness. Distinguish unknown, overdue, estimated and confirmed ETA. Never invent lead times.

## Schedule and attention list

Full scheduling follows procurement. Everyone can view the shared calendar. Proposed event states: tentative, confirmed, started, cancelled. Schedule portions independently. Warn about crew overlap; do not assume all crews have identical skills or availability.

Keep readiness checks separate: material completeness, crew confirmation, customer/site readiness, and delivery/acclimation arrangements. Unknown is different from confirmed. Acclimation requirements are entered by staff based on the product; the app does not prescribe durations.

Allow unresolved dates with clear warnings. Proposed first attention window: seven calendar days, configurable and pending trial feedback. Show actionable reasons, affected portion/date, and links to resolve them. Prioritize overdue/started-date issues ahead of approaching dates. Surface received-material gaps, ETA after installation, overdue or unknown ETA, missing crew confirmation, unknown/not-ready site, and unresolved delivery/acclimation. Supply-only jobs use fulfillment checks rather than installer checks. Suppress cancelled and started events from pre-start reminders while preserving history.

No messages are sent automatically. Notes document calls and outcomes. Changing a schedule must not imply that the customer or installer was notified.

## Work orders and extras

Generate a draft from the selected job portions, quantities, and scope. Rates come from the business rate sheet when supplied; use clearly labeled synthetic rates for demonstrations. Support crew-specific overrides and separate prep, travel, and extra lines. Record units and calculation basis explicitly.

The owner, PM, and project owner can edit and approve changes. Keep actor, timestamp, old/new values, and reason for revisions; preserve prior issued versions. Changing a rate template must not change an existing work order. Print an installer-facing version with agreed pay and scope; do not include unrelated customer sales pricing.

Record extra work and agreed pay inside the generator, including phone agreements entered by an authorized user. Show the original issued amount, approved changes, and current approved total. A printable change summary helps explain later installer bills; matching and paying invoices remain outside trial scope.
