// Interactive hosted smoke test. Credentials/sessions stay in process memory.
// Requires the built/running app and synthetic-only permission to create a jacket.
import { createServerClient } from '@supabase/ssr';
import { createInterface } from 'node:readline/promises';
import { randomUUID } from 'node:crypto';
import { syntheticPdf } from './synthetic-fixture.mjs';

async function ask(label) {
  const line = createInterface({input:process.stdin,output:process.stdout});
  try { return (await line.question(label)).trim(); } finally { line.close(); }
}
async function password() {
  if (!process.stdin.isTTY) throw new Error('Interactive terminal required');
  process.stdout.write('Password (hidden; never saved): ');
  return new Promise((resolve,reject) => {
    let value = ''; const raw = process.stdin.isRaw;
    process.stdin.setRawMode(true); process.stdin.resume();
    const finish = (cancelled=false) => {
      process.stdin.off('data',read); process.stdin.setRawMode(raw); process.stdin.pause(); process.stdout.write('\n');
      if (cancelled) reject(new Error('Cancelled')); else resolve(value);
    };
    const read = data => {
      for (const char of data.toString()) {
        if (char === '\u0003') return finish(true);
        if (char === '\r' || char === '\n') return finish();
        if (char === '\u007f' || char === '\b') value = value.slice(0,-1);
        else if (char >= ' ') value += char;
      }
    };
    process.stdin.on('data',read);
  });
}
function ensure(value,label) { if (!value) { process.stdout.write(`FAIL ${label}\n`); throw new Error(label); } process.stdout.write(`PASS ${label}\n`); }
async function login(email) {
  let jar = [];
  const client = createServerClient(process.env.SUPABASE_URL,process.env.SUPABASE_PUBLISHABLE_KEY,{
    cookies:{getAll:() => jar,setAll:values => {for (const item of values) jar = [...jar.filter(x => x.name !== item.name),item];}},
    auth:{autoRefreshToken:false},
  });
  const result = await client.auth.signInWithPassword({email,password:await password()});
  if (result.error) {
    // Only known technical codes/statuses: never email, password, or provider message.
    const known = ['invalid_credentials','email_not_confirmed','over_request_rate_limit','over_email_send_rate_limit','user_banned','unexpected_failure'];
    const code = known.includes(result.error.code) ? result.error.code : 'unclassified';
    const status = Number.isInteger(result.error.status) && result.error.status >= 400 && result.error.status <= 599 ? result.error.status : 'unknown';
    process.stdout.write(`FAIL Auth sign-in: ${code} (HTTP ${status})\n`);
    if (code === 'invalid_credentials') process.stdout.write('Use the existing pmPLUS Auth user, not the Supabase dashboard login. Check the same credentials privately in the app.\n');
    throw new Error('Sign-in failed');
  }
  return {client,cookie:() => jar.map(x => `${x.name}=${x.value}`).join('; ')};
}
const origin = process.env.APP_ORIGIN;
const sessions = [];
async function request(account,path,options={}) {
  return fetch(new URL(`/api/${path}`,origin),{signal:AbortSignal.timeout(30000),...options,headers:{Origin:origin,...(account ? {Cookie:account.cookie()} : {}),...options.headers},redirect:'manual'});
}
const send = (account,path,value) => request(account,path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(value)});
try {
  if (!origin || !process.env.SUPABASE_URL || !process.env.SUPABASE_PUBLISHABLE_KEY) throw new Error('Configure local environment first');
  process.stdout.write('Creates one clearly named SYNTHETIC job/PDF/note in the configured project. No cleanup/deletion is automatic.\n');
  if (await ask('Type SYNTHETIC to continue: ') !== 'SYNTHETIC') throw new Error('Cancelled');
  const editor = await login(await ask('Enabled editor email: ')); sessions.push(editor);
  ensure((await request(editor,'session')).ok,'editor session and current staff access');
  const part = name => ({id:randomUUID(),name,flooring_type:null,scope:null,dependencies:null,proposed_date:null,supply_only:false,
    materials:[{id:randomUUID(),product:'SYNTHETIC-PRODUCT',supplier:null,variation:null,quantity:'999999999999.1234',unit:'sq ft'}]});
  const data = {title:`SYNTHETIC hosted verification ${new Date().toISOString()}`,customer_name:'Example only',customer_contact:null,site_address:null,
    po_reference:'030000-SYNTH-VERIFY',proposal_reference:'0007-SYNTH-PN',design_associate:'Synthetic Riley',scope:null,portions:[part('Carpet - bedrooms'),part('LVT - bathroom')]};
  data.portions[0].scope = 'Bedroom one and bedroom two. Synthetic preparation instructions only.';
  const created = await send(editor,'jobs',{id:null,version:null,data}); ensure(created.ok,'manual jacket saved through app server');
  const {id} = await created.json();
  const note = await send(editor,`jobs/${id}/notes`,{body:'Synthetic hosted check. Unknown fields intentionally remain empty.'}); ensure(note.ok,'attributed note saved');
  const uploaded = await request(editor,`jobs/${id}/attachments`,{method:'POST',headers:{'Content-Type':'application/pdf','X-Filename':'synthetic-hosted.pdf'},body:syntheticPdf()});
  ensure(uploaded.ok,'private PDF uploaded, verified and finalized'); const attachment = (await uploaded.json()).id;
  const reopened = await (await request(editor,`jobs/${id}`)).json();
  ensure(reopened.portions.length === 2 && reopened.site_address === null && reopened.notes.length === 1,'reopened portions, unknown data and note');
  ensure(reopened.portions[0].materials[0].quantity === '999999999999.1234','decimal quantity preserved exactly');
  ensure(reopened.po_reference === data.po_reference && reopened.proposal_reference === data.proposal_reference && reopened.design_associate === data.design_associate,'PJ/PO leading zeros, separate PN and salesperson persisted');
  const summaries = await (await request(editor,'jobs')).json();
  ensure(summaries.some(job => job.id === id && job.proposal_reference === data.proposal_reference),'job summary contains PN for reference search');
  const {proposal_reference: _pn, design_associate: _da, ...legacy} = data;
  ensure((await send(editor,'jobs',{id,version:reopened.version,data:legacy})).ok,'older form payload accepted');
  const preserved = await (await request(editor,`jobs/${id}`)).json();
  ensure(preserved.proposal_reference === data.proposal_reference && preserved.design_associate === data.design_associate,'older payload preserves PN and salesperson');
  ensure((await send(editor,'jobs',{id,version:preserved.version,data:{...data,proposal_reference:null,design_associate:null}})).ok,'explicit clearing accepted');
  const cleared = await (await request(editor,`jobs/${id}`)).json();
  ensure(cleared.proposal_reference === null && cleared.design_associate === null && cleared.po_reference === data.po_reference,'cleared fields remain unknown without changing PJ/PO');
  ensure((await send(editor,'jobs',{id,version:cleared.version,data})).ok,'synthetic reference values restored for shared review');
  const downloaded = await request(editor,`attachments/${attachment}`);
  ensure(downloaded.ok && Buffer.from(await downloaded.arrayBuffer()).equals(syntheticPdf()),'authorized download matches original bytes');
  ensure((await request(null,`attachments/${attachment}`)).status === 401,'anonymous app download denied');
  const stale = await send(editor,'jobs',{id,version:999,data});
  ensure(stale.status === 409,`stale edit rejected (HTTP ${stale.status})`);
  const afterStale = await (await request(editor,`jobs/${id}`)).json();
  ensure(afterStale.version === cleared.version + 1 && afterStale.proposal_reference === data.proposal_reference,'stale edit leaves saved version and reference unchanged');
  const reviewerEmail = await ask('Second enabled reviewer email (blank skips multiuser check): ');
  if (reviewerEmail) {
    const reviewer = await login(reviewerEmail); sessions.push(reviewer);
    const shared = await request(reviewer,`jobs/${id}`); ensure(shared.ok,'second staff account reopens shared jacket');
    const sharedJob = await shared.json();
    ensure(sharedJob.proposal_reference === data.proposal_reference && sharedJob.design_associate === data.design_associate,'second staff account sees persisted intake references and salesperson');
    ensure((await request(reviewer,`attachments/${attachment}`)).ok,'second authorized reviewer downloads private PDF');
    ensure((await send(reviewer,'jobs',{id:null,version:null,data})).status === 403,'reviewer cannot create/edit jackets');
  } else process.stdout.write('SKIPPED hosted second-account verification\n');
  const restrictedEmail = await ask('Enabled job reader without PDF access email (blank skips restriction check): ');
  if (restrictedEmail) {
    const restricted = await login(restrictedEmail); sessions.push(restricted);
    ensure((await request(restricted,`jobs/${id}`)).ok,'restricted reader can open jacket');
    ensure((await request(restricted,`attachments/${attachment}`)).status === 403,'restricted reader cannot download PDF');
    const direct = await restricted.client.storage.from('job-pdfs').download(`${id}/${attachment}.pdf`);
    ensure(!!direct.error,'restricted direct Storage request denied');
  } else process.stdout.write('SKIPPED hosted restricted-account verification\n');
  process.stdout.write('Hosted smoke test finished. Synthetic jacket retained for manual review; no credentials or environment values printed.\n');
} catch {
  process.stderr.write('Hosted check stopped. No provider details, credentials or configuration were logged. Inspect the last PASS line and project setup; synthetic records may remain.\n'); process.exitCode = 1;
} finally {
  for (const account of sessions) await account.client.auth.signOut({scope:'local'}).catch(() => {});
}
