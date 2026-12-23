# ADR 001 — Shared trial application

> **Scope update (2026-12-23):** ADR 001 is the approved architecture for the historical manual milestone 1/1a. The December [procurement-first scope](PROJECT_BRIEF.md) supersedes its earlier no-extraction/no-supplier-integration limitation for later milestones; base architecture and operational gates remain. See the [December addendum](#december-2026-scope-addendum) below.

Date: 2026-10-26. Status: **Architecture approved for milestone 1 by the user's implementation request.** Operating policies and real-data access remain subject to the gates below.

Read alongside [confirmed decisions](DECISIONS.md), [workflows](WORKFLOWS.md), and [delivery plan](DELIVERY_PLAN.md). Architecture approval does not change unresolved business rules. The job-jacket slice is implemented; see [verification](MILESTONE_1.md) and [setup](SETUP.md). Hosted schema/accounts and real-data readiness are separate steps.

## Trial workflow and decision boundaries

The project owner manually enters and checks 2–5 jobs against exported Salesforce PDFs. Each job jacket combines customer/site details, external PO reference, scope, portions, material requirements, attachments, and attributed notes. Portions allow different flooring, dependencies, crews, and dates; supply-only work ends at fulfillment.

Staff record orders and ETA provenance manually, follow actual material routes, note discrepancies and partial deliveries, reserve job material, and receive/sell/correct warehouse stock. Supplier pickup and direct-to-site delivery need not pass through the warehouse. Procurement, location, staging, and completeness remain distinct facts. Partial notes must not establish full readiness.

The shared calendar and explainable attention list expose material, crew, site, and delivery/acclimation gaps. Staff record relevant conversations; changing a date does not notify anyone. Authorized staff generate printable work orders and record approved extras with history. The trial ends at actual installation starting: coordination must work without paper, although printed installer copies remain useful. Supply-only cases alone cannot establish trial success.

**Confirmed:** manual PDF handoff with no Salesforce API; multi-portion and supply-only jobs; protected job reservations; basic inventory; shared calendar visibility; readiness warnings; adjustable crew rates and work-order history; owner/PM/project-owner management and approval of work-order changes; shared notes; supported Windows laptop, Samsung tablet, and iPhone browsers. No AI runtime or API key is needed for the historical milestone 1 slice. Automated messaging, integrations, detailed bins, structured partial movements, and invoice reconciliation were outside the original October trial; see the December addendum for newly planned extraction and procurement preparation.

**Proposed:** the stack and operating policies below; named staff accounts/shared persistence as the architecture baseline; portion/entity structure and transaction model; immutable issued work-order revisions; estimated/confirmed ETA labels; tentative/confirmed/started/cancelled event states; configurable seven-day attention window; staff-only access. These are consistent with the discovery documents but must not be reported as user-approved decisions. The conceptual data model is not an approved schema.

## Recommendation

Use a **single Next.js application in TypeScript**, with responsive React pages and server-side application services, deployed as one paid Render Node web service. Use **Supabase Pro** for managed PostgreSQL, Supabase Auth, and a private Storage bucket for original PDFs. Keep one business workspace; do not build SaaS tenancy or external portals. Use SQL migrations committed with the application and a locked dependency file. No separate API service, queue, realtime service, or microservices are needed for the first slice.

The browser sends authenticated requests to the application. The server validates the session and active staff membership, authorizes the operation, validates input, and accesses shared database records. Domain logic belongs in server modules rather than page components. Milestone 1 uses Supabase's authenticated Data API with the user's verified JWT and RLS, plus checked transactional SQL RPCs, instead of managing raw pooled SQL connections. This keeps runtime credentials limited to a publishable key and staff sessions. Migration/admin credentials remain separate. If direct SQL is later needed, use a restricted pooled runtime role and explicit transaction-local verified identity. Never accept an actor ID or permission claim supplied by a form. Do not let a privileged service credential turn arbitrary browser input into unrestricted database access.

Use invite-only email/password accounts, with public signup disabled, configured transactional email for invitations/reset, secure session cookies, CSRF/origin protection, and sign-out. Account disabling must take effect through a current active-membership check on each protected request, including downloads, even if an auth token has not expired. Recommend MFA for staff with rate/approval access and provider administrators. Exact sign-in policy remains subject to owner agreement before real records.

### Permissions and private PDFs

Model explicit capabilities (job read/edit, attachment read/upload, inventory edit, schedule edit, rates read, work-order manage/approve), rather than assuming every staff role can see every field. Calendar visibility does not grant PDF or pay-rate visibility. Enforce capabilities in server handlers, queries, exports, and attachment routes; omit restricted fields from responses. Implement later work-order capabilities only in their agreed slice. Deny unspecified capabilities by default.

For synthetic milestone 1, propose a project-owner editor and a second authorized reviewer account, with no real data and no invitation of other staff until their access is agreed. Use synthetic roles to test both allowed and denied access. This is a development baseline, not a settled staff permission matrix.

Keep PDF bytes in a nonpublic bucket, with opaque object keys and database metadata containing job ID, uploader, timestamp, size, content type, checksum, and upload state. Every upload/download checks current job and attachment permissions. Stream downloads through the authenticated server route with private/no-store caching, avoiding a reusable public URL. Bucket policies must also reject unauthorized direct storage requests. Service keys stay on the server and never in browser bundles, source control, or logs.

Propose a configurable 20 MiB PDF limit for initial validation, checked against the representative document before finalizing. Validate file signature as well as extension/type, generate safe download names, serve as an attachment with nosniff, and avoid inline active-document rendering. PDF-only validation does not establish that a file is harmless; use a maintained malware scanner or an agreed controlled staff-upload policy before real-data deployment. Do not introduce extraction/OCR in milestone 1; milestone 2 now plans reviewed extraction under the December addendum.

Database and object storage cannot share one atomic commit: create a pending upload record, upload to an immutable key, verify the object, then mark it ready. Reconcile failed/pending records and orphan objects without exposing incomplete attachments. Replacement creates a new object; retain the prior object until the approved retention process permits deletion.

### Persistence and competing edits

Use relational foreign keys and constraints, stable internal UUIDs, explicit units, decimal-safe quantities/money, and actor/time attribution. External PO references are searchable but not globally unique. Milestone 1 stores only its required job, portion, requirement, note, attachment, user/access, and audit data; future entities are not a reason to scaffold later features now.

Use version numbers for mutable records: an update must match the version the user loaded; conflicts show the latest record and require review instead of silent overwrite. Append notes and audit entries with server-attributed identity/time. Save each related business change and its audit event in one database transaction. Refresh shared records on navigation/save and offer a visible refresh action; simultaneous editing need not require live presence or websockets.

In later slices, inventory operations use atomic transactions/locking and unique idempotency keys so retries cannot double-receive or sell reserved stock. Preserve historical work-order rate/scope snapshots in issued revisions. These are future correctness constraints, not features to implement in milestone 1. Proposed implementation timestamps use UTC; business schedule dates/timezone need a separate decision before the calendar slice.

### Responsive workflow

Make the job jacket the primary navigation unit, with portions, requirements, source PDF, and notes together. Use readable forms, labeled unknown states, touch-sized controls, and stacked layouts on phones instead of requiring wide tables. Keep save/conflict/error feedback explicit. First-slice review must cover Windows desktop, Samsung tablet, and iPhone browser sizes and actual file upload/download behavior. The app requires connectivity; offline synchronization is not proposed.

## Questions that block the first slice

There is no unanswered business rule that prevents a clearly labeled **synthetic** milestone-1 prototype using these proposed defaults. Before treating the first slice as approved for implementation, accept or amend this architecture. The following are the only unresolved inputs specific to its correct intake/access behavior or real-data deployment:

| Question | Needed when | Owner / proposed way forward |
| --- | --- | --- |
| Which fields from one representative redacted PDF must be entered, which can remain unknown, and what qualifies as a checked intake? | Finalizing milestone-1 intake acceptance | Project owner + sales; obtain the sample outside source control. Until then use synthetic fields from WORKFLOWS.md and make missing values explicit. |
| Which initial named staff may view/edit each job and view/upload its PDFs? May all trial participants see customer/site information? | Before real accounts/data; implement deny-by-default boundaries in slice 1 | Owner; approve a minimal capability matrix and the second-account reviewer. Calendar visibility alone cannot answer this. |
| Who owns/pays for hosting, what region and sign-in policy are acceptable, and what retention/deletion and recovery targets are acceptable for records, PDFs, and backups? Who operates recovery? | Before provisioning paid production services or uploading real data | Project owner + owner; approve budget and policies below, name primary/backup operators, and verify provider regions and email delivery. No jurisdiction or retention rule is assumed. |

Rates, taxes, rounding, crew overrides, inventory opening counts/conversions, warning priorities, calendar timing, acclimation rules, detailed dependencies, and who records later trial events do **not** block this slice. They remain tracked in DECISIONS.md for the relevant milestones. A rate sheet and units/calculation examples are foundation preparation for later work, not prerequisites for a manual job jacket without work orders or stock arithmetic.

## Deployment and operating costs

Use business-controlled provider accounts with MFA and two named administrators. Develop locally with synthetic data; use a separate synthetic staging project for review. Never clone real PDFs or records into previews. Store deployment secrets in provider secret stores. Select compatible nearby regions after residency requirements are agreed. Configure TLS, auth redirect allowlists, email sender, and restricted database/storage policies before enabling real invitations.

Deploy a reproducible build from a reviewed commit after checks pass. Apply versioned migrations through a controlled release step, not on every web process startup. Prefer backward-compatible additive migrations; verify a backup before destructive changes. Smoke-test login, job reopen, permissions, and PDF access after release. Roll back application code to the prior build where schema-compatible; use a forward repair or planned restore for data changes. The web service filesystem is disposable and must hold neither authoritative records nor PDF archives.

Prices checked 2026-10-26, in **USD before taxes/FX**, not a quote:

| Cost | Planning basis |
| --- | --- |
| Production application | Render paid web compute starts at $7/month. Budget more if memory/traffic measurements require a larger instance or the applicable workspace plan adds charges. |
| Database, auth, private storage | Supabase Pro starts at $25/month; approximately $32/month combined base for one small production project and one entry app instance, within included allowances/compute credits. |
| Other recurring costs | Budget $10–30/month as an estimate for independent encrypted backups, transactional auth email, and monitoring at trial volume; domain registration is additional. This is an allowance, not verified vendor pricing. |
| Staging and growth | A separate paid Supabase project adds compute starting at $10/month; a second paid app instance adds compute cost. Synthetic local/free staging may reduce this, subject to provider limits. Database size, PDF storage, egress, email volume, and larger compute can increase charges. |

Plan roughly **$45–75/month for a small trial**, with staging choices and taxes potentially increasing it; confirm the actual checkout total before provisioning. Set spend alerts and review storage/egress monthly. Developer/support labor is separate and likely exceeds hosting cost. Do not rely on free sleeping services or unverified free-tier recovery for live coordination. This historical estimate excludes AI/provider, Salesforce, SMS, and accounting costs; it is not a budget for the revised procurement prototype.

Sources: [Render pricing](https://render.com/pricing), [Supabase pricing](https://supabase.com/pricing), and [Render free-service limitations](https://render.com/docs/free). Provider plans and rates can change; recheck at deployment.

## Backups and recovery

Supabase Pro documents seven days of daily database backups. **Database backups do not include Storage object bytes**, so they are not a complete PDF recovery solution. See [database backup coverage](https://supabase.com/docs/guides/platform/backups).

Propose nightly encrypted logical database exports plus a PDF-object copy and a manifest of object keys/checksums to separate business-controlled backup storage, using separate credentials from runtime access. Retain 30 daily recovery sets pending owner approval. Enable object versioning or immutable retention on the backup destination so accidental source deletion is not immediately mirrored into loss. Back up migration versions and configuration instructions; keep secrets in a separate recoverable credential vault, never the repository. Explicitly verify auth identity export/restore coverage; a generic application-schema dump alone may omit it. Document re-invitation/password reset if credentials/sessions cannot be restored.

For each nightly set, record start/end and completeness, retain attachment versions spanning the database snapshot, and verify every referenced ready attachment exists in the manifest. Treat incomplete sets as failed; alert the named operator. For a consistent planned recovery point, briefly pause writes/uploads during capture or use a verified snapshot-and-object-version procedure. A successful backup job without a restore test is insufficient.

Proposed recovery objectives: **at most 24 hours of lost changes (RPO)** and **one business day to restore service (RTO)**, dependent on a trained operator; these are targets, not provider guarantees. More frequent backups or paid point-in-time recovery are needed if unacceptable. Database PITR alone still does not recover PDF bytes. A nightly backup failure can breach the RPO and requires prompt attention.

Before real-data use, restore one synthetic recovery set into an isolated environment: restore schema/data and identity/access records, recover all referenced objects, compare counts/checksums, reconfigure secrets/auth redirects, and test authorized and denied downloads plus a second-user job reopen. Record elapsed recovery time and gaps. For an incident, stop writes, preserve the damaged state, select a complete set, restore to isolation, validate, then switch the app connection and reconcile lost changes from staff records. Avoid restoring directly over the only surviving copy. Repeat the drill quarterly and after material storage/auth changes. Production-data restore drills require the same access and retention controls as production.

## Maintenance and tradeoffs

One language and one application deployment keep review and debugging manageable; managed database/auth/storage remove much server administration. PostgreSQL, SQL migrations, and ordinary PDF objects provide a practical export path. Render can be replaced by another Node/container host. Supabase auth identities, policies, and storage APIs still create migration work; a database export alone is not provider independence.

The tradeoff is two runtime providers plus independent backup storage, email configuration, and permission-policy discipline. A small single instance has no high-availability promise and provider outages can stop coordination; add redundancy only when trial evidence warrants the cost. Do not make the first slice a self-hosted database/auth project. A local-only browser store cannot meet shared persistence and multiuser access requirements. A separate mobile app would duplicate maintenance without resolving a trial need.

Assign an operator and alternate before real data. Review backup failures and service errors each working day; patch security issues promptly, review dependencies monthly, and review staff access, bills, restore results, and retention quarterly. Logs should carry request IDs and technical errors, not PDF contents, signed links, credentials, customer details, or rate values. Audit records are business history, not a substitute for backups. Configure monitoring for uptime, errors, failed backups, capacity, and spend. Document provider ownership, credential recovery, releases, restore steps, and offboarding in the eventual runbook.

## Approval and first-slice exit

Milestone 1 implements the manual job-jacket slice. Its evidence must show synthetic multi-portion intake, visible missing data, attributed notes, persistence after restarting the app and reopening on another device/account, rejected unauthorized PDF/direct-object requests, disabled-user denial, upload failure recovery, and a competing-edit conflict. See MILESTONE_1.md for the checks actually performed and hosted/device gaps. Before real data, approve the access/hosting policies and complete the recovery drill. No later milestones are authorized by this ADR.


## December 2026 scope addendum

Keep Next.js/TypeScript, Supabase Auth/PostgreSQL/private Storage and existing Render target. The existing implementation and credentials remain unchanged; a free synthetic device preview is prepared separately in DEVICE_PREVIEW.md. New AI-assisted extraction, missing-SKU lookup, supplier playbooks, TinyFish/portal cart preparation and email drafting are planned; manual workflow remains available. There is no approval for automatic checkout/sending or bulk inbox access. No new provider, API key, paid service, cost estimate or deployment is approved by this scope change.

Before milestones requiring providers, write a focused ADR for each integration: data flow and minimum payload, legitimate/authorized data access, regional/privacy/retention and cost review, private PDF processing, credential storage/rotation and browser-session isolation, safe server-side authorization/validation, timeout/retry/idempotency, user review, audit/observability without sensitive content, fallback and recovery. Treat PDF/page/email content as untrusted data, not executable instructions. Do not send full PDFs, customer data or supplier credentials to unapproved providers. Keep API keys/server credentials out of the browser and source control. Evaluate the separate TinyFish POC rather than assuming an interface; initially use mock adapters and authorized non-submitting tests. Provider results do not authorize purchasing; an employee manually checks out a reviewed cart or sends a reviewed draft. Record submission evidence separately from preparation.

Email confirmation monitoring is a future design: establish mailbox identity, least-privilege read access, cadence, consent, matching/deduplication and review; manual entry first. Update budget and recovery design to cover any additional services and stored product/playbook/order data before real deployment; database/PDF backups and existing real-data gates still apply. Preserve stable portion/material identities before linking later entities (milestone 1b). Current [delivery plan](DELIVERY_PLAN.md) governs the new sequence.
