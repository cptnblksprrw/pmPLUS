// Prints only bounded status labels, never URLs, keys, response bodies or exception details.
const url = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
if (!url || !key) { console.log('Configuration: missing URL or publishable key.'); process.exit(1); }
let parsed;
try { parsed = new URL(url); } catch { console.log('Configuration: invalid URL.'); process.exit(1); }
if (parsed.protocol !== 'https:' && !['localhost','127.0.0.1'].includes(parsed.hostname)) { console.log('Configuration: HTTPS required for hosted projects.'); process.exit(1); }
let publishable = key.startsWith('sb_publishable_');
if (!publishable) { try { publishable = JSON.parse(Buffer.from(key.split('.')[1],'base64url').toString()).role === 'anon'; } catch { /* invalid */ } }
if (!publishable) { console.log('Configuration: expected a publishable/anon key, not an administrative credential.'); process.exit(1); }
try {
  const headers = {apikey:key,...(key.startsWith('eyJ') ? {Authorization:`Bearer ${key}`} : {})};
  const auth = await fetch(new URL('/auth/v1/settings',parsed),{headers,signal:AbortSignal.timeout(15000)});
  console.log(`Auth connection: HTTP ${auth.status}.`);
  if (auth.ok) { const settings = await auth.json(); console.log(`Public signup disabled: ${settings.disable_signup === true ? 'yes' : 'no — disable before staff use'}.`); }
  const rest = await fetch(new URL('/rest/v1/jobs?select=id&limit=0',parsed),{headers,signal:AbortSignal.timeout(15000)});
  const result = await rest.json().catch(() => ({}));
  const code = typeof result.code === 'string' && /^[A-Z0-9]{4,12}$/.test(result.code) ? result.code : 'none';
  console.log(`Anonymous jobs probe: HTTP ${rest.status}, code ${code}.`);
  if (['PGRST205','42P01'].includes(code)) console.log('Milestone 1 migration: not visible/applied.');
  else if (rest.status === 401 || rest.status === 403) console.log('Milestone 1 jobs endpoint exists; anonymous access denied as expected.');
  else console.log('Migration/access state requires review; do not assume the project is ready.');
  const intake = await fetch(new URL('/rest/v1/jobs?select=proposal_reference,design_associate&limit=0',parsed),{headers,signal:AbortSignal.timeout(15000)});
  const intakeResult = await intake.json().catch(() => ({}));
  const intakeCode = typeof intakeResult.code === 'string' && /^[A-Z0-9]{4,12}$/.test(intakeResult.code) ? intakeResult.code : 'none';
  console.log(`Milestone 1a column probe: HTTP ${intake.status}, code ${intakeCode}.`);
  if (intakeCode === '42703') console.log('Milestone 1a columns are not visible. Apply migration 003 before running the updated app.');
  else console.log('Verify milestone 1a migration/RPC with an authenticated synthetic save; this anonymous probe does not establish readiness.');
  if (!auth.ok) process.exitCode = 1;
} catch { console.log('Connection check failed (network/timeout). No connection details were logged.'); process.exitCode = 2; }
