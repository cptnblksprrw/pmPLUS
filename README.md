# pmPLUS

A shared workspace for a flooring business, carrying Salesforce sales handoffs through procurement, material tracking, scheduling and installation start.

## Current status (2026-12-23)

Milestones 1 and 1a (manual job jacket and intake refinement) are implemented and were locally verified with synthetic data in October. The user confirmed migrations 001–004 and successful hosted editor, reviewer and PDF-restricted-reader checks, including the corrected stale-edit check. The user also confirmed retained-job availability after app restart. Actual-device checks, current connection/retest after the pause and real-data operational gates remain. A separate free Render HTTPS synthetic preview is configured but not deployed; no service or URL has been confirmed. The December planning update does **not** implement new features or verify the live Supabase instance.

The local synthetic baseline and milestone 1b are verified. Migration 005 preserves portion and material IDs on save and requires a separate approved rollout for a hosted project. The project owner confirmed shared authorized intake drafts, multiple separately reviewed jackets per PDF and server-side upload verification. The revised synthetic PDF intake batch is ready for explicit launch; no provider has been selected. [Execution queue](docs/CODEX_EXECUTION.md) · [Milestone 1b](docs/STABLE_IDENTITY.md) · [PDF intake design](docs/PDF_INTAKE_DESIGN.md)

## Revised prototype

1. Staff manually upload Salesforce PDFs; extract and review job details, portions and products, while preserving manual intake.
2. Identify products and missing supplier SKUs using a growing, verified product database.
3. Review configurable sundry suggestions after jacket creation; enter quantities manually initially.
4. Allocate/reserve available inventory; order shortages separately per supplier and job PO.
5. Plan ordering around a default of 21 days before proposed installation, with manual early preparation and explicit readiness.
6. Prepare portal carts (using the separate TinyFish POC as a starting point) or order-desk email drafts using reusable, approved supplier playbooks. A person reviews and manually submits/sends.
7. Track supplier confirmations, ETAs and receiving. Incoming confirmation-email automation is a desired next capability; mailbox and monitoring details remain open.

Procurement is the first prototype priority. Full installation scheduling/readiness and work-order generation follow it. The original 2–5 real-job trial through installation start remains the broader end-to-end goal, subject to operational safeguards.

## Start here

- [Project brief and scope](docs/PROJECT_BRIEF.md)
- [Workflows and business rules](docs/WORKFLOWS.md)
- [Conceptual data model](docs/DATA_MODEL.md)
- [Current delivery plan and acceptance checks](docs/DELIVERY_PLAN.md)
- [Decisions, superseded scope, and open questions](docs/DECISIONS.md)
- [Business discovery questions](docs/BUSINESS_DISCOVERY.md)
- [Architecture ADR 001 (historical foundation; December scope addendum)](docs/ARCHITECTURE_DECISION.md)
- [HTTPS phone/tablet preview setup](docs/DEVICE_PREVIEW.md)
- [Application setup and first staff login](docs/SETUP.md)
- [Milestone 1 verification record](docs/MILESTONE_1.md)
- [Intake refinement plan](docs/INTAKE_REFINEMENT_PLAN.md)
- [Milestone 1a verification and rollout](docs/MILESTONE_1A.md)
- [Prompts for building agents](docs/AGENT_PROMPTS.md)
- [Continuous Codex execution queue and progress](docs/CODEX_EXECUTION.md) (opt-in; launch from an explicitly approved task batch)

Application source, planning documents and synthetic fixtures belong in this repository. Customer PDFs, installer rates, credentials, supplier credentials and operational records stay out of source control and logs.

## Run locally

Requires Node 24 and a configured Supabase project. Run `npm ci`, follow [setup](docs/SETUP.md) to configure ignored `.env.local` with SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY and APP_ORIGIN, run `npm run check:connection`, then `npm run dev` and open `http://localhost:3000`. Do not reapply previously applied migrations just because the project was paused. Existing job records live in shared PostgreSQL and private PDF Storage. The currently implemented manual slice needs only the publishable key and staff session; new service credentials/provider choices are not yet approved or required to run it.
