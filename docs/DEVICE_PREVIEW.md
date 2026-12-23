# HTTPS preview for phone and tablet review

Prepared 2026-10-28. Status: **configuration prepared; no hosted app service or URL provisioned yet.** Render integration was found but is not confirmed connected. This is a synthetic device-review environment within milestone 1a, not a real-data production release.

The user confirmed the retained synthetic job remained available after the agent restarted the local application. The hosted editor/reviewer/restricted-reader checks also passed as operator-reported. Actual Samsung tablet and iPhone/Safari workflow checks are the remaining milestone acceptance work.

## Proposed service

Deploy the existing Next.js server as a Render **Web Service**, using the existing private GitHub repository and Supabase project. Render's [Next.js guide](https://render.com/docs/deploy-nextjs-app) distinguishes a full server app from a static export; this app needs its server routes. Do not create a static site, another database, or a persistent app disk.

Use [render.preview.yaml](../render.preview.yaml) explicitly for the free synthetic preview. The original `render.yaml` specifies the paid Starter plan and remains the architecture's proposed production configuration; importing it would not select Free.

| Setting | Value |
| --- | --- |
| Repository / branch | Existing private pmPLUS GitHub repository / `main` |
| Root directory | Empty; `package.json` is at the repository root |
| Service name | `pmplus-synthetic-preview`, or the available name returned by Render |
| Runtime / instance | Node / Free |
| Node version | `24.14.1` |
| Build | `npm ci && npm run build` |
| Start | `npm start -- --hostname 0.0.0.0 --port $PORT` |
| Health check | `/api/health` |
| Automatic deploys | Off during this controlled review |
| Database / PDFs | Existing configured synthetic Supabase project and private bucket |

The [Free web service](https://render.com/docs/free) includes managed TLS, sleeps after 15 idle minutes, and takes about a minute to wake. Free compute, build and bandwidth allowances apply. It is suitable for this temporary synthetic review, not the proposed live-business deployment. No paid service or plan upgrade is authorized by choosing this preview; inspect the service preview before creation.

## Runtime configuration

Set these values privately in Render's environment settings:

- `SUPABASE_URL`: reuse the current synthetic project's value from ignored `.env.local`.
- `SUPABASE_PUBLISHABLE_KEY`: reuse that project's publishable key. Do not configure a service-role/admin key.
- `APP_ORIGIN`: the **exact assigned HTTPS preview origin**, for example `https://<assigned-service>.onrender.com`, with no path or trailing slash. Do not use the example hostname as a real value.

Keep local `.env.local` configured for localhost. The hosted environment is separate. The exact hosted APP_ORIGIN is required for server-side origin checks; HTTPS also permits the production session cookies. Existing staff accounts and private PDF authorization remain in force.

Use the Render-assigned URL rather than predicting an available hostname. If service creation returns the URL only afterward, set the exact APP_ORIGIN and redeploy before attempting sign-in or device tests. A health response alone is insufficient: check `configured: true` and exercise an authenticated save/download.

## Provision and verify

1. Add the Render app to the chat and connect the intended business/test account, or use Render's dashboard directly. Give Render access to the intended private repository. No Render connection, GitHub authorization to Render, or hosting account is assumed completed by this guide.
2. For Blueprint deployment, commit/push the reviewed preview file, then import **that** file using the Blueprint Path field. See [Render Blueprints](https://render.com/docs/infrastructure-as-code). Alternatively create a Web Service with the settings above; check the selected source revision and its required schema. Migration 005 (stable jacket identity) has passed synthetic local checks; if deploying the new 1b code, obtain hosted rollout approval, apply only 005 to the existing 004 synthetic instance following SETUP.md, and verify stable portion/material IDs on an edit/reopen before relying on the new behavior. Do not push unrelated working changes as part of this step.
3. Confirm the instance is Free, inspect any usage/billing implications, set the environment values privately, and deploy the intended source commit. For a Blueprint, set Auto Sync to No as well as leaving service automatic deploys off, so configuration changes remain deliberate. No migration or seed operation should run at app startup. The user already confirmed 001–004 on this Supabase project; do not replay them. Applying 005 or later migrations requires separate hosted approval; never migrate from app startup.
4. Verify the assigned HTTPS URL, health/configured status, staff sign-in, job reopen, unknown fields and authorized PDF download. Anonymous and restricted-reader downloads must remain denied. A reachable login page does not establish device acceptance.
5. Open the HTTPS URL on the actual Samsung tablet and iPhone/Safari. Use existing staff accounts privately. Exercise manual intake/save, search by PJ/PO and PN, refresh/reopen, visible unknowns, attributed notes, and synthetic PDF upload/download. Record device/browser, scenario, outcome and any defect in MILESTONE_1A.md. Avoid customer values in screenshots/reports.

The preview remains dependent on Supabase and Render availability; the local Windows app does not need to run for a hosted preview. Its URL can be reachable over ordinary internet access while the application requires staff sign-in. This setup does not satisfy the separate live-data permissions, retention, onboarding, backups or recovery gates.
