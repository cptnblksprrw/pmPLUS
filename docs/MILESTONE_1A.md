# Milestone 1a — intake refinement

> **Scope update (2026-12-23):** Historical implementation/verification remains valid as recorded. The user’s latest October close-out records retained-job availability after app restart; actual-device and session refresh/expiry checks remain. The [current delivery plan](DELIVERY_PLAN.md) adds reviewed extraction and procurement after recovering baseline and protecting stable identity; no new implementation or tests are claimed by this documentation update.

Implemented on 2026-10-27 following the user's authorization of [INTAKE_REFINEMENT_PLAN.md](INTAKE_REFINEMENT_PLAN.md); verification status updated 2026-10-28. **Local acceptance checks passed. Hosted role checks and retained-job availability after app restart are operator-confirmed. Actual-device review remains outstanding.** Migrations 003/004 are applied; milestones 2–5 have not been implemented.

## Result and changed files

- Job jackets now have separate optional PN / proposal reference and Design associate / salesperson fields. The existing `po_reference` data is preserved and labelled PJ / PO reference. Both references remain text, with leading zeros and no strict prefix, uniqueness, or relationship rule. PN's business interpretation remains a working assumption.
- The existing job list displays/searches both references. Search still filters the existing list of up to 100 recently updated jobs; this change does not add global server-side search.
- Portion guidance combines appropriate rooms by product or distinct scope. Staff retain labour/preparation instructions, exclusions, and unresolved selections in scope/notes rather than treating every proposal row as a physical material. No existing portion is automatically regrouped.
- Unknown PN/DA and other intake details remain visible and saveable. Unknown proposed dates appear in a separate scheduling follow-up group. Source checks use existing attributed notes, with filename/page guidance; no approval state is inferred.
- A phone list-sizing issue exposed by the extra reference line was fixed so cards retain their content height within the scrolling list.

| Files | Change |
| --- | --- |
| `supabase/migrations/202610270003_intake_references.sql` | Transactional additive columns; replacement checked save RPC; omitted-key preservation, explicit clearing, bounded text/type validation, and effective new-field values in audit after-data. Existing migrations are unchanged. |
| `supabase/migrations/202610270004_explicit_job_conflict.sql`, `src/lib/server/http.ts` | Follow-up for the hosted conflict failure: return/map `PT409` rather than raising a deterministic business conflict as a retryable serialization failure. Already applied 001/002/003 are unchanged. |
| `src/lib/model.ts`, `src/app/api/[...path]/route.ts` | Optional save keys retain omission versus null; new form defaults and grouped unknowns; PN included in list response. |
| `src/components/workspace.tsx`, `src/app/globals.css` | Entry/read/search/summary changes, intake guidance, unknown groups, source-note guidance, and phone card sizing. |
| `tests/intake-upgrade.test.ts`, `tests/validation.test.ts`, `tests/support/database.ts` | Populated 001/002 upgrade, restart, older payloads, clearing, audit/access and validation checks; harness can stop at an older migration for upgrade testing. |
| `tests/browser/workflow.spec.ts`, `tests/support/provider.ts` | Full synthetic intake/reopen/search/clear/access workflow, minimal unknown intake, phone content sizing, and accurate flat API projections in the local protocol harness. |
| `scripts/check-connection.mjs`, `scripts/verify-hosted.mjs` | Bounded-status new-column probe; interactive synthetic hosted smoke test extended for the new fields, old payloads, clearing and second-user reads. |
| `README.md`, planning documents, `SETUP.md`, `MILESTONE_1.md`, this record | Current status, decision boundaries, rollout and review instructions. Existing document-review planning and handoff work were preserved. |

No package/dependency changes, account provisioning, original PDF changes, AI, or later milestone features were performed. Hosted migrations were applied by the operator, and the operator-run verifier retained synthetic jackets/PDFs/notes for review; no cleanup/deletion was automatic. Private examples remain ignored and untracked at their named paths; synthetic PDFs alone were used in tests.

## Checks performed

- `npm.cmd run typecheck`: passed. Production build's TypeScript check also passed after the final UI adjustment.
- `npm.cmd test`: **6 passed**. Includes a file-backed database populated using unmodified 001/002, upgraded by 003, populated with new fields, and then upgraded by 004/reopened. Job columns, portions, material quantities, notes, attachment metadata/object policies and existing audit records survive unchanged. New values persist after restart and are readable as a second authorized user. Production validation plus SQL preserve omitted values; explicit null/blank clears them independently. Direct invalid types/lengths and stale/restricted writes are rejected atomically. Audit after-data retains effective values on old-form saves.
- Existing SQL access tests passed against all four migrations: denied direct writes/self-escalation/TRUNCATE/sequence use, anonymous reads, restricted/direct PDF access, immutable objects, disabling and upload recovery. No new staff capabilities were granted.
- `npm.cmd run build`: passed after the final app/CSS changes.
- `npm.cmd run test:browser`: **2 passed** after the phone fix and tighter provider projections. Checks a carpet portion covering two bedrooms plus separate bathroom LVT, distinct references, PN/PJ search, one intended material per portion, old API payloads preserving values, UI clearing, minimal unknown intake, attributed source note, second-account reopening, authorized exact PDF bytes, restricted/anonymous app and direct-object denial, and competing saves.
- Inspected synthetic desktop, tablet, and phone screenshots. Widths tested: 1280, 800, and 390 pixels; no horizontal overflow. Phone list content-height check passed after preventing card shrink. These are Chrome/Windows viewport checks, not actual Samsung/iPhone/Safari results. Screenshots/traces stay in ignored `test-results/`.
- `npm.cmd run check:connection`: hosted **read-only** check passed for Auth (200), signup disabled, anonymous jobs denied (401 / 42501). The new-column probe initially returned **400 / 42703**. After the user confirmed applying 003, the probe returned **401 / 42501** with no missing-column error. This is consistent with the added columns being visible; it does not verify authenticated RPC behavior. No URL, key, response body, password, or customer values were printed.
- After restarting the review server with network access, the user confirmed that sign-in to the updated app works. This is operator-confirmed hosted Auth access, not confirmation that the new save/clear/legacy-payload or multi-account checks passed.
- The user then reported `FAIL stale edit rejected` from the sequential hosted runner. Since it stops at its first failed assertion, this indicates the earlier new-field save/read, summary PN, older-payload preservation, explicit clearing/restoration, attributed note, private PDF upload/download and anonymous denial checks completed. That inference is based on runner order, not an agent-inspected terminal log. At that point the conflict and subsequent multi-account checks were not accepted.
- After 004, the user confirmed no repeating 40001 errors remained, then supplied `PASS stale edit leaves saved version and reference unchanged` and `Hosted smoke test finished`. The preceding HTTP-409 assertion and all editor checks therefore completed. The provided output explicitly says `SKIPPED hosted second-account verification` and `SKIPPED hosted restricted-account verification`. These are user-reported hosted results, not an agent-operated browser/terminal session; no credentials were shared.
- On 2026-10-28 the user reported rerunning `verify:hosted` and successfully passing the remaining tests for both accounts. This supersedes those earlier skips: authorized reviewer reopen, persisted PN/design associate, PDF access and denied job edits; restricted reader job access with denied app PDF and direct Storage downloads. The evidence is the user's report, not an agent-inspected terminal transcript. No account identities or credentials were shared. This runner creates a new jacket and does not establish the separate retained-job/app-restart or actual-device cases.
- Later on 2026-10-28 the agent stopped its previous app process, restarted the built app with Supabase network access, and received health HTTP 200 / configured true. The user had retained a synthetic job URL and reported everything was still available after the restart, following the reviewer-reopen instructions. This closes the retained-job/app-restart case as operator-reported; no job URL, account identity or customer values were recorded. It does not establish actual phone/tablet behavior.

### Hosted conflict correction

The original save RPC used SQLSTATE `40001` for optimistic-version mismatches. Supabase [documents retry loops for this use of 40001](https://supabase.com/kb/troubleshooting/high-cpu-and-infinite-transaction-retries-when-using-custom-error-codes-in-rpc-functions); the recommended explicit HTTP conflict code is `PT409`. This explains a provider behavior that the old local transport did not model and is consistent with the observed hosted failure. Migration 004 changes only that exception within the otherwise preserved 003 function. The app maps PT409 to HTTP 409, and the local transport now fails fast on a business 40001 rather than masking the issue. Upgrade tests populate 003's new fields before applying 004 and assert the new error code. The hosted runner prints the received HTTP status and checks the saved version/reference remain unchanged after rejection. Its app requests have a 30-second timeout.

After this correction, all six SQL/validation checks, the production build/TypeScript check, and both browser workflows passed again. The stronger transport returns explicit PT409/HTTP 409 and would fail on a business 40001. The built app was restarted with network access and the user reported the hosted editor/conflict recheck passed. See SETUP.md for targeted operator inspection if a retrying backend remains active in another project; no backend termination was performed by application code or by the agent.

The sandbox initially prevented the test runner from querying Windows user information, and blocked outbound provider access. Synthetic tests/browser checks and the bounded read-only probe were rerun successfully with the required execution access. The first local review server was also network-restricted: its logs confirmed repeated Auth fetch failures. It was stopped and restarted with network access before requesting a new staff sign-in attempt. These environment failures were not evidence of invalid account credentials. The hosted verifier now prints only allowlisted Auth error codes/bounded statuses when sign-in fails; no provider messages or account values are emitted.

## Apply and review

1. The user confirmed applying [003](../supabase/migrations/202610270003_intake_references.sql) and [004](../supabase/migrations/202610270004_explicit_job_conflict.sql); do not rerun any of 001–004 on this project. For another project still at 001/002, apply 003/004 in order; for a fresh project apply 001–004. Follow [SETUP.md](SETUP.md) for history/target checks and any confirmed retry-backend cleanup. The runtime publishable key cannot apply schema changes or inspect/terminate backends.
2. After successful SQL application, run `npm.cmd run check:connection`. Confirm the column-not-visible error is gone. This probe alone cannot verify the save RPC or staff permissions.
3. Build/start the matching app (`npm.cmd run build`, then `npm.cmd start`), or use `npm.cmd run dev` locally. Apply the schema before deploying the new app; the new job-list query needs the PN column. The built app was started locally on port 3000 for review after the user confirmed 003. No external deployment was performed.
4. In a synthetic jacket, enter distinct PJ/PO and PN text, a fictional design associate, combined-bedroom carpet and separate bathroom LVT portions, and explicit material units. Leave some fields/date unknown. Save, search by each reference, reopen, and add a note identifying the synthetic PDF/page checked.
5. On 2026-10-28 the user reported completing the reviewer/restricted-reader checks and later confirmed the retained job remained available after the agent restarted the app. Those cases are recorded as passed; no account recreation or additional migration is needed. Continue actual tablet/phone review using a reachable synthetic test URL. The [HTTPS preview](DEVICE_PREVIEW.md) is configured in a separate file but not provisioned yet. Do not copy credentials into chat or files.

During an app rollback, retain additive columns and the updated RPC; an older form omits the new keys and the RPC preserves their values. Do not drop columns or restore the old RPC/40001 exception. The prior app's old conflict-code mapping may need the PT409 mapping backported for a usable conflict message. Snapshot/version checks still reject stale edits at the database.

## Remaining gaps

The December Cloud rerun passed typecheck, all six SQL/validation tests, the production build, and both unchanged browser workflows using installed Chromium. The default Chrome channel was unavailable in Cloud. See [BASE-01 and BASE-02](CODEX_EXECUTION.md#open-questions-and-checkpoints) for commands and evidence. No local application fix was needed. The fresh run used the loopback synthetic provider and did not repeat hosted or actual-device checks.

Hosted role and retained-job/app-restart checks passed as reported by the user. Actual mobile device and auth refresh/expiry review remain pending. The user prefers a hosted HTTPS URL because the devices are not currently on the home PC network. A separate free Render preview configuration and DEVICE_PREVIEW.md are prepared; no Render service/URL or connection is confirmed. Browser automation was unavailable, so hosted checks were operator-run with credentials private. Local evidence remains distinct from operator reports.

Final staff/PDF access, retention, auth invitations/reset flow, controlled uploads or scanning, independent database/PDF backups, recovery drill and deployment ownership remain the existing real-data gates. Source PDFs may contain costs/margins, so attachment permissions must be agreed before broader access. QBO, Produced on Date, payment processes, and later scheduling/rate decisions remain outside this slice; no answer to them is required for the nullable intake refinement.

## Prompt 2a acceptance audit

Reviewed the entire prompt and adjacent milestone prompts on 2026-10-27 against implementation, test code and recorded evidence; updated 2026-10-28 for the user-reported hosted account results. Status: **implementation complete; full milestone acceptance remains open**. The remaining items are verification/access work, not requests for new features.

| Requirement | Evidence/status |
| --- | --- |
| Read guidance/current changes and preserve unrelated planning | Done; existing planning work retained. |
| Optional PN/DA, PJ/PO preservation, leading zeros, summary/search and visible unknowns | Implemented; local SQL/browser checks and hosted editor results recorded above. |
| Product/scope portions, combined rooms, distinct materials versus labour, attributed source notes | Implemented using existing fields; combined-bedroom/separate-bathroom browser case passed. |
| Additive upgrade, old payloads, explicit clearing, audit/RLS/grants and concurrency | Local populated 001/002 → 003 → 004 upgrade passed. Hosted editor save/clear/legacy/conflict checks passed as operator-reported. |
| Shared persistence after restart and second-user reopening | Local checks passed; hosted reviewer and retained-job availability after the agent's restart passed as reported on 2026-10-28. |
| Restricted private PDF access, including direct access | Local SQL/browser tests passed; hosted reviewer/restricted reader app/direct-Storage checks passed as reported on 2026-10-28. |
| Desktop/tablet/phone layout review | Chrome/Windows viewports passed; actual Samsung tablet and iPhone/Safari workflow checks remain open under the refinement plan. |
| Synthetic data and private source handling | No source PDF reuse for testing; both private examples remain ignored/untracked at their named paths. |
| Setup, migration/rollout instructions, changed files/checks/gaps and short staff walkthrough | Supplied in this record and SETUP.md. A staff-run walkthrough is useful feedback, but no separate formal staff approval requirement has been agreed. |
| Stop at 1a and retain decision boundaries | Done; no later features, AI, payment tracking or integrations were added. PN semantics remain provisional; QBO/Produced on Date stay open without blocking this implementation. |

To close the remaining acceptance items:

1. Provision the reachable synthetic HTTPS preview described in DEVICE_PREVIEW.md, after connecting the intended Render account. The prepared configuration has not created a service and is not a live-data deployment.
2. Run the intake/reopen/source-PDF workflow on the actual tablet and phone and record device/browser results. The current PC loopback URL cannot serve as their test URL.
3. Update this checklist and delivery status with the device results, fixing only demonstrated defects. Hosted roles and retained-job/restart checks are complete as operator-reported. Do not proceed automatically to later milestones; next approved slice follows the current delivery plan.

The broader production access, recovery/retention, auth onboarding and operational gates above remain separate. They must be resolved before live business data, but they do not justify expanding this intake refinement with unrelated features. Prompt [2b in AGENT_PROMPTS.md](AGENT_PROMPTS.md#2b-close-out-milestone-1a-acceptance) is the focused next-agent handoff.
