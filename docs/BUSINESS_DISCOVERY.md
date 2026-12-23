# Business discovery — owner interview

Prepared 2026-12-23. This is a question list, not established operating procedures. Record answers and examples in DECISIONS.md as confirmed by the owner/PM; mark assumptions and disagreements. Keep actual customer files, order details, prices/rates and credentials outside Git. Start with a recently completed job and walk the documents through ordering, receiving and installation. Focus first on procurement.

## Priority questions

- [ ] Walk through real job from sale to order. What must be confirmed and by whom before order? Boss reports deposit, approval and final measures happen before ordering; what evidence/exceptions exist and what simple clearance signal should pmPLUS record?
- [ ] What information is missing/incorrect on Salesforce PDFs? What is manually added to jacket/order sheet? Which fields are mandatory vs unknown? What happens on product selection changes?
- [x] Project owner confirmed: multiple jackets per Salesforce PDF, shared unfinished drafts for any authorized employee, server verification before extraction. [PDF intake design](PDF_INTAKE_DESIGN.md)
- [ ] Collect redacted/synthetic examples of one PDF split into distinct jobs; how are product rows, quantities and shared scope allocated? Confirm the eventual real staff capability matrix and retention/cleanup policy.
- [ ] How do staff identify exact product/SKU, supplier, variation and unit? Where do they look up absent SKUs? Who verifies and corrects catalogue data? Any suppliers with reusable product lists (later import)?
- [ ] Which sundries are typical/required for each flooring type/method (carpet underpad, loose lay glue, patch, subfloor)? What exceptions, compatibility, coverage, package size and quantity calculation rules apply? Who reviews/dismisses additions?
- [ ] What suppliers are used, how does each place orders (portal, order-desk email, other), required reference/format/delivery details and approval steps? What are the most common ordering errors? What should manual checkout/send review verify?
- [ ] What does the 21-day default target mean operationally? Which products/suppliers need longer lead times, business-day or rush exceptions? Who chooses early ordering; should system prepare automatically when due or only show due queue?
- [ ] How do employees know all required products are ordered? How handle partially ordered jobs, shortages, full package amounts, substitutions, special pricing, returns, duplicate orders and cancellations?
- [ ] What stock is kept, how counted, reserved and sold? Who owns inventory adjustments? How handle partial allocation, leftovers, damaged/wrong products and direct delivery/supplier pickup?
- [ ] Where are order confirmations/ETAs/backorders sent or recorded? Which mailbox (if any) may be read, who reviews matched/ambiguous confirmations and how often? Manual recording first.
- [ ] What tasks, repeated questions and mistakes cost the most time or money? What would a successful procurement-first prototype demonstrate?

## Later installation + access questions

- [ ] How is initial date determined, confirmed, changed, or communicated? How should multi-portion/multi-crew jobs be scheduled?
- [ ] What readiness conditions must be met (material, site/customer, crew, delivery/acclimation)? Who checks dependencies and manufacturer requirements?
- [ ] How do supply-only jobs end? How are installer assignments, rates, quantities, prep, travel, extras, approvals and revisions handled?
- [ ] Who can view/edit jobs and source PDFs, verify products/rules, maintain playbooks, prepare and record submitted orders, update stock/ETA/schedule, view rates and approve work orders?
- [ ] What hosting/data ownership, retention/deletion, invitation/reset, recovery and operating budget are acceptable? Who is primary/backup operator?
- [ ] What narrow procurement pilot would be useful before installation management? Which employees/2–5 representative real jobs could participate after operational gates?

## Example documents to obtain privately

Representative Salesforce PDFs (including uncertain/missing SKUs, PJ/PN if available and multi-flooring cases); completed job jackets and order sheets; supplier/order-method list, portal cart and order-desk email examples with no credentials; supplier confirmations/ETA/backorders; sundry quantities and inventory allocation examples; receiving discrepancies; later installer rates and work orders. Use synthetic or appropriately redacted replacements in tests/commits. Real PDFs and business numbers stay private.

## Record answers

| Question / business rule | Owner's answer or example (redacted) | Confirmed / proposed / open | Needed by milestone |
| --- | --- | --- | --- |
| | | | |
