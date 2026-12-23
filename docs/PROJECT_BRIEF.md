# Project brief

Updated 2026-12-23 after project restart and procurement requirements discovery. See [DECISIONS.md](DECISIONS.md) for confirmed decisions, open business questions, and superseded scope; [DELIVERY_PLAN.md](DELIVERY_PLAN.md) controls implementation order.

## Business problem

Job information is split between paper jackets, staging sheets, a whiteboard, Salesforce, email, calls, and texts. Staff repeatedly ask whether products were ordered or received, whether someone contacted a customer or supplier, and whether a job is ready. The owner carries ordering and management responsibilities; the PM handles scheduling and warranty pressure. Product identification, missing sundries, and repeated supplier ordering steps require manual knowledge. Capture that knowledge and make current facts visible to staff.

The team includes four salespeople, two warehouse workers, an office admin, a bookkeeper, the owner, a PM, and the project owner assisting with production. Access and editing responsibilities beyond work orders still need refinement.

## Procurement-first prototype — confirmed direction

1. Manually upload Salesforce-exported PDFs (not email/scanner auto-ingestion). Automatically extract customer/site, job references, scope, products, quantities/units and proposed dates when present; allow review, corrections, explicit unknowns and manual intake as a fallback. Retain the original private PDF and require server-side verification before extraction. Any authorized employee can resume an unfinished intake draft. One uploaded PDF may intentionally produce multiple separately reviewed jackets; retries must not accidentally create additional jobs.
2. Create a shared digital job jacket with multiple product/work portions and supply-only support. Preserve the meaning of PJ/PO, PN and design associate as recorded in DECISIONS.md.
3. Maintain a reusable product and supplier database that stores supplier-specific verified SKUs. If a SKU is absent, look it up using an appropriate supplier catalogue/AI-assisted process or staff input; verify before use and retain validated findings for future orders. Bulk catalogue imports are not an initial priority.
4. After the jacket is created and before ordering, evaluate customizable sundry rules and present suggested additions to the PM. Underpad for applicable carpet and glue for applicable loose lay are given examples; patch/subfloor are typical optional additions. Review or dismiss suggestions and enter quantities manually in the first prototype. Actual rule details, applicability and later calculations require business confirmation.
5. Allocate available stock to each job requirement and protect reservations against general sale. If stock is insufficient, reserve the available matching amount and order the shortage (review supplier packaging/unit constraints). Preserve explicit units; no guessed conversions.
6. Prepare separate supplier orders per job PO, not consolidated across different job POs. Allow multiple supplier orders for one job. Default target ordering date is approximately three weeks (21 calendar days) before the proposed installation date; employees can manually prepare early. Allow for products with longer lead times; defaults and exceptions beyond the 21-day baseline require discovery. The boss reports commercial prerequisites such as deposit, approval and final measurements occur before ordering; do not assume a specific software gate or payment workflow until clarified.
7. Support supplier portal and order-desk email ordering. For unknown methods, staff teach the system through natural-language instructions, guided demonstrations or a combination as feasible; record an editable, reusable supplier-specific playbook after validation/review. The separate TinyFish POC can prepare a cart and return discrepancies for user review; inspect that repo before integration.
8. Human approval remains mandatory. The system prepares a portal cart or email draft; an employee reviews and manually checks out/sends. Do not automatically submit, send or claim a purchase. Record actual submission and supplier confirmation separately.
9. Track orders, estimated/confirmed ETAs, backorders, product movement/receiving, discrepancies, basic stock and shared notes. Eventually extract confirmation emails; mailbox/access, check frequency and matching rules need further design. Manual confirmation entry must work first.

The prototype should demonstrate the complete procurement workflow for synthetic jobs, including one portal and one email scenario, a previously unknown supplier playbook, a missing SKU, sundry review, stock shortage and human handoff. Real supplier activity requires approved authorization and private data/credential safeguards; demonstration does not require placing a real order.

## Broader production-management scope — still intended

- Shared calendar, independently scheduled portions, crew assignments and daily attention list explaining missing material, ETA/date conflict, crew/site and delivery/acclimation conditions.
- Editable, printable work orders with standard rates, crew adjustments, prep, travel, extras, authorized approval and attributed change history.
- Shared notes and manually recorded communications; supply-only jobs end at fulfillment.
- Owner, PM and project owner retain work-order management/approval responsibility.

## Trial boundaries

The first operational trial originally targets 2–5 actual jobs entered/reviewed by the project owner. The broader success criterion remains installation starts without paper being necessary for coordination (printed installer work orders remain supported). A narrower procurement pilot can occur before full scheduling/work orders if approved, after permissions, deployment, backups/recovery and external-service safety gates are satisfied. Supported devices: Windows laptops, Samsung tablets and iPhones via responsive browser.

## Deferred or not authorized

Salesforce API access, automatic source-document ingestion, automatic order submission/checkout or sending, unsupported unattended supplier automation, automatic customer/installer messaging, bulk supplier catalogue ingestion (backburner), advanced calculated sundry quantities, accounting/QuickBooks/CompanyCam integration, warranty/go-back workflows, detailed warehouse bins, structured partial material movements beyond initial notes, full installer invoice reconciliation and external portals. Confirmation-email ingestion is a desired later enhancement within procurement; design it separately rather than adding broad inbox access now. No real business documents, rates, credentials or operational records in Git.
