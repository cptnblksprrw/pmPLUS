# Workflows and business rules

Confirmed requirements are identified in PROJECT_BRIEF.md. The following operational details are proposed defaults unless listed as confirmed in DECISIONS.md.

## Intake and job structure

Attach the original Salesforce PDF, enter the customer/site, PJ/PO reference, scope, product identity, quantity and unit, and proposed dates when known. Track unknown information explicitly instead of guessing it. The project owner checks trial entries. A PJ/PO reference is an external reference, not necessarily a unique application job identifier; retain it as text, including leading zeros.

Group portions by product or distinct work scope, following the user's document-review clarification. Multiple rooms using the same product can share a portion, with rooms listed in its scope; different products can form different portions. Do not automatically copy proposal sections or split a portion merely because dates/crews change. Each portion can have material requirements and installation events; the exact treatment of multiple dates/crews within a portion remains a milestone-3 design decision. The job jacket provides the combined view. A supply-only job ends at fulfillment rather than requiring installer readiness.

Milestone 1a records PN separately from PJ/PO and adds an optional design associate (salesperson), after migration 003 is applied. PN's distinct meaning and Salesforce origin remain a working assumption pending a future source example containing both references. Blank references or salesperson details remain visibly unknown and do not prevent a save. Do not infer PN from PJ/PO or require the salesperson to have an application account.

During manual review, distinguish physical materials from installation labour, preparation, freight, and other charges. Enter materials with their stated quantity and unit; retain relevant labour/preparation instructions, exclusions, unresolved selections, and quantity bases in scope/notes until the work-order slice. Do not derive installer pay from customer pricing, automatically reconcile material and labour quantities, convert units, or apply a waste percentage. A printing date is not an installation date, and a cancellation signature field is not approval evidence.

Manual source-check guidance: use an existing attributed note to identify the attachment/pages checked and unresolved discrepancies. The app records the note, not a formal approval. Milestone 1a groups unknown intake details separately from unknown proposed scheduling dates; both remain visible and saveable. Payment dates/terms are outside scope, and QBO/Produced on Date remain unresolved. See the [bounded refinement plan](INTAKE_REFINEMENT_PLAN.md) and [verification](MILESTONE_1A.md).

## Ordering and material movement

Ordering remains external and manual. Record supplier, related PO/job, ordered products, order date, ETA, and notes. A job may need multiple supplier orders at different times.

Expose these facts: not ordered, ordered, in transit, ready for supplier pickup, received at warehouse, staged, collected by installer, delivered, and onsite. Do not force every material through every status: supplier pickup and direct delivery are different routes. Staged is a preparation fact; receipt and onsite presence are separate facts. Keep movement history and attribution when correcting current state.

On receiving, compare product identity, unit, and quantity against the requirement/order. Provide a visible discrepancy note rather than silently marking incorrect product as ready. Partial receipts and movements use prominent notes initially; do not infer that the entire requirement is received or ready while a shortage is noted. Structured partial fulfillment is deferred.

An ETA is optional and labeled estimated or supplier-confirmed. Never invent lead-time values. Supplier/product defaults, if later entered, are estimates. Unknown ETA and overdue ETA should be distinguishable.

## Inventory

Maintain product identity and explicit units. Proposed quantity model: warehouse on-hand minus warehouse reserved equals available. Inbound material is not on-hand. Job reservations survive changes in material location, but warehouse availability only considers warehouse stock. Do not mix boxes, square feet, linear feet, or rolls without an explicit conversion rule.

Receive, reserve/release, sell/remove, and correct stock through attributed transactions. Reject sales that consume reserved stock. Require a reason for corrections. Record job links when relevant. Do not count the same receipt once as a job receipt and again as a separate inventory addition. All quantity changes must be atomic on the server.

## Schedule and attention list

Everyone can view the shared calendar. Proposed event states: tentative, confirmed, started, cancelled. Schedule portions independently. Warn about crew overlap; do not assume all crews have identical skills or availability.

Keep readiness checks separate: material completeness, crew confirmation, customer/site readiness, and delivery/acclimation arrangements. Unknown is different from confirmed. Acclimation requirements are entered by staff based on the product; the app does not prescribe durations.

Allow unresolved dates with clear warnings. Proposed first attention window: seven calendar days, configurable and pending trial feedback. Show actionable reasons, affected portion/date, and links to resolve them. Prioritize overdue/started-date issues ahead of approaching dates. Surface received-material gaps, ETA after installation, overdue or unknown ETA, missing crew confirmation, unknown/not-ready site, and unresolved delivery/acclimation. Supply-only jobs use fulfillment checks rather than installer checks. Suppress cancelled and started events from pre-start reminders while preserving history.

No messages are sent automatically. Notes document calls and outcomes. Changing a schedule must not imply that the customer or installer was notified.

## Work orders and extras

Generate a draft from the selected job portions, quantities, and scope. Rates come from the business rate sheet when supplied; use clearly labeled synthetic rates for demonstrations. Support crew-specific overrides and separate prep, travel, and extra lines. Record units and calculation basis explicitly.

The owner, PM, and project owner can edit and approve changes. Keep actor, timestamp, old/new values, and reason for revisions; preserve prior issued versions. Changing a rate template must not change an existing work order. Print an installer-facing version with agreed pay and scope; do not include unrelated customer sales pricing.

Record extra work and agreed pay inside the generator, including phone agreements entered by an authorized user. Show the original issued amount, approved changes, and current approved total. A printable change summary helps explain later installer bills; matching and paying invoices remain outside trial scope.
