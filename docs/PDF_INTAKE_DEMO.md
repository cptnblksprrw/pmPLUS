# Synthetic PDF intake walkthrough

## Start the loopback demo

Use Node 24. From the PM Plus repository, run:

```sh
npm ci
npm run build
npm run demo:intake
```

Open http://localhost:3100/intake once both servers are ready. The demo uses its own database and PDF directory under `.local/intake-demo`. The two generated PDFs are in `.local/intake-demo-fixtures`. Use Ctrl+C to stop both servers. Restarting the demo reopens the same synthetic records.

| Account | What to demonstrate |
| --- | --- |
| `editor@example.test` | Upload, select candidates and save a draft |
| `editor2@example.test` | Resume, correct, approve and publish the shared draft |
| `reviewer@example.test` | Open published jackets and download their PDF |
| `noPdf@example.test` | Open published jacket details with restricted PDF access |

All four accounts use the fictional password `Synthetic-only-2026!`. Use separate browser profiles or a private window to hold two sessions at once.

## Review and publish two jackets

1. As the first editor, upload `juniper.pdf` and select **Extract simulated candidates**. Check the page references and the two possible site addresses. Apply the job name, PJ / PO and PN candidates. Add the bedroom carpet and bathroom LVT suggestions. Use the portion selector to assign each material row to the relevant portion. Retain the labour line as scope. Choose **Installation** for each portion and save the draft.
2. Open the same intake URL as the second editor. Change the carpet quantity and save. Submitting an edit from the first editor’s older revision should leave that tab’s unsaved entry visible and show a conflict. Use **Reload saved draft** to continue with the latest version.
3. Confirm review and whole-PDF access, select **Approve this revision**, then select **Publish jacket**. Open the published jacket and inspect its portions, private PDF and **View intake review**.
4. Return to the shared source. Confirm that you intend to create a separate jacket, then select **Add another jacket from this PDF**. Give the new target its own title and work type. Add the same carpet source row with a distinct quantity to demonstrate an overlap. Save, review the warning, explain the intentional overlap and approve. Publish and open the second jacket. The two jacket URLs differ and their private downloads contain the same verified original.
5. As the reviewer, open both published jacket URLs and download the PDF. Open the intake URL from step 2 to see the access restriction. As the PDF-restricted user, open a published jacket and check that the PDF download is unavailable.

## Continue manually after extraction fails

Upload `simulated-failure.pdf` and run simulated extraction. The first attempt reports temporary unavailability. Enter a title and portion, specify the work type, save, review and publish. The jacket links to the verified original. A separate retry uses **Retry simulated extraction**. **New job jacket** in the job list opens the existing manual workflow, including when a source cannot be verified.

## Acceptance scope

Local validation uses PGlite and a loopback Supabase protocol harness. Its requests execute the migration functions and database policies with synthetic staff identities. Concurrent HTTP retry checks use the harness’s serialized database session. Chromium viewport checks cover desktop, tablet and phone widths.

The loopback verifier accepts the exact bytes of supported fictional fixtures. The extractor returns deterministic candidates for those fixtures. Production verification, approved provider and representative-document accuracy, the final staff permission matrix, shared-row allocation policy and retention are open. Hosted acceptance, session expiry and refresh, and actual Samsung tablet and iPhone/Safari checks remain open under ACCEPT-01.
