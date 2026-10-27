# Starter prompts for AI building agents

Use these sequentially in an agent with access to this repository. Review each result before moving on. The repository documents provide the business context; do not paste real customer PDFs or rate sheets into public issues.

## 1. Review the foundation and propose architecture

> Read AGENTS.md and every document in docs/. Summarize the trial workflow, distinguish confirmed decisions from proposals, and identify only the open questions that block the first build slice. Propose one maintainable architecture for a responsive, authenticated, multiuser browser app with shared persistence and private PDF attachments. Explain operating costs, deployment, backups/recovery, and maintenance tradeoffs. Record the proposal in an architecture decision document. Do not implement features yet, add AI extraction, or assume Salesforce APIs. Do not request an AI API key; the initial workflow needs no AI runtime.

## 2. Build one usable job jacket

> Use the approved architecture decision and implement milestone 1 in docs/DELIVERY_PLAN.md. Build a complete manual intake-to-reopened-job workflow, including PDF attachment, job portions, materials, and attributed notes. Use synthetic data. Implement server-side access and shared persistence. Keep unknown fields visible. Verify persistence across users and attachment access restrictions. Report changed files, checks performed, and remaining gaps; do not proceed to later milestones.

## 3. Track materials and inventory

> Read docs/WORKFLOWS.md and docs/DATA_MODEL.md. Implement milestone 2 only. Keep procurement, location, readiness, and warehouse availability distinct. Handle alternate delivery routes, reservations, explicit units, attributed stock transactions, duplicate requests, and concurrent changes. Partial movements remain prominent notes and must not imply full readiness. Verify that receiving cannot double-count stock and sales cannot consume reserved stock. Do not add warehouse bins or supplier integrations.

## 4. Build the PM's daily workspace

> Implement milestone 3: a shared calendar and explainable daily attention list linked to job portions. Treat the seven-day warning window as a proposed configurable default. Include missing material, ETA conflicts, unknown or overdue ETAs, crew confirmation, site readiness, and delivery/acclimation. Allow tentative dates with warnings. Do not infer that changing a date means anyone was notified. Verify warnings appear and clear from source data, cancelled/started work is handled, and supply-only work does not require an installer.

## 5. Generate work orders with traceable extras

> Implement milestone 4 using the provided rate sheet when available; otherwise use clearly marked synthetic rates. Support crew adjustments, prep/travel/extras, authorized approval, immutable issued versions, and print layout. Show original issued total, approved changes, and current approved total. Preserve historical values when templates change. Verify calculations and authorization with meaningful tests. Do not build accounting integration or claim to reconcile installer invoices.

## 6. Prepare a trial and assess readiness

> Review the implemented system against docs/DELIVERY_PLAN.md. Run the synthetic cases and inspect desktop, tablet, phone, and print workflows. Identify any blocker to using 2–5 real jobs, including data persistence, permissions, recovery, and confusing handoffs. Produce a concise trial guide for the project owner, owner, PM, and warehouse, plus an honest pass/fail record. Do not declare the trial successful until real installation starts have been observed and paper reliance has been recorded.

## Reusable instruction for each implementation session

> Work on one agreed slice. Read existing code and repository instructions first. Make routine reversible implementation choices yourself. Ask only when an unresolved business rule materially affects the result; otherwise record a clearly labeled assumption. Do not add features beyond the trial scope. Finish the slice, verify the important behavior, and explain how a staff member can review it.
