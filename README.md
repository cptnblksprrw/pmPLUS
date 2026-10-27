# pmPLUS

A shared workspace for a flooring business to carry approved sales quotes through materials, scheduling, and installation start.

Status: the architecture was approved for milestone 1. The job-jacket app, Supabase migrations and synthetic verification are implemented. First hosted staff sign-in, job save/read and private PDF upload passed. Apply follow-up migration 002 and finish the hosted multi-account smoke test before accepting this as a trial deployment.

## Start here

- [Project brief and scope](docs/PROJECT_BRIEF.md)
- [Workflows and business rules](docs/WORKFLOWS.md)
- [Conceptual data model](docs/DATA_MODEL.md)
- [Delivery plan and trial checks](docs/DELIVERY_PLAN.md)
- [Decisions and open questions](docs/DECISIONS.md)
- [Approved architecture (ADR 001)](docs/ARCHITECTURE_DECISION.md)
- [Application setup and first staff login](docs/SETUP.md)
- [Milestone 1 verification record](docs/MILESTONE_1.md)
- [Prompts for building agents](docs/AGENT_PROMPTS.md)

The first trial follows 2–5 real jobs entered personally by the project owner from Salesforce PDFs. Success means installation begins without paper being necessary for coordination. Printed installer work orders remain supported.

Application source, planning documents, and synthetic fixtures belong in this repository. Customer PDFs, installer rates, credentials, and operational records stay out of source control and logs.

## Run locally

Requires Node 24 and a configured Supabase project. Run `npm ci`, follow [setup](docs/SETUP.md) to configure ignored `.env.local`, apply the migration and enable a staff account, then run `npm run dev` and open `http://localhost:3000`. Job records live in shared PostgreSQL and PDFs in private Storage, not browser storage. The web application needs only the publishable key, never an administrative key. No AI service/key is used.
