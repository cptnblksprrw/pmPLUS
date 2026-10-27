import { createClient } from '@supabase/supabase-js';
import { randomBytes, randomUUID, createHash } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { syntheticPdf } from './synthetic-fixture.mjs';

// This command provisions only fixture staff and a fictional jacket, deliberately opt-in.
if (process.env.SYNTHETIC_SEED_CONFIRM !== 'synthetic-project-only') throw new Error('Set SYNTHETIC_SEED_CONFIRM=synthetic-project-only in .env.local after verifying the target project.');
const url = process.env.SUPABASE_URL; const key = process.env.SUPABASE_PUBLISHABLE_KEY; const adminKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
if (!url || !key || !adminKey) throw new Error('Configure the synthetic project URL, publishable key and admin service-role key locally.');
const admin = createClient(url,adminKey,{auth:{persistSession:false,autoRefreshToken:false}});
const password = randomBytes(24).toString('base64url');
const staff = [
  {name:'editor',job_edit:true,attachment_read:true,attachment_upload:true,active:true},
  {name:'reviewer',job_edit:false,attachment_read:true,attachment_upload:false,active:true},
  {name:'noPdf',job_edit:false,attachment_read:false,attachment_upload:false,active:true},
  {name:'disabled',job_edit:false,attachment_read:true,attachment_upload:false,active:false},
];
function check(result) { if (result.error) throw new Error('Synthetic provisioning failed. Check project setup and migration; no provider details are logged.'); return result.data; }
// Refuse to overwrite existing fixture identities/passwords. Re-running does not reset staff.
const existing = check(await admin.auth.admin.listUsers({perPage:1000}));
if (existing.users.some(u => staff.some(s => u.email === `${s.name.toLowerCase()}@example.test`))) throw new Error('Fixture users already exist; do not reset them. Use the existing synthetic login or a fresh test project.');
await mkdir('.local',{recursive:true});
await writeFile('.local/synthetic-login.txt',`Synthetic project fixture password (all four accounts): ${password}\n${staff.map(s => `${s.name.toLowerCase()}@example.test`).join('\n')}\n`,{flag:'wx'});
for (const person of staff) {
  const email = `${person.name.toLowerCase()}@example.test`;
  const created = check(await admin.auth.admin.createUser({email,password,email_confirm:true}));
  check(await admin.from('staff').insert({id:created.user.id,display_name:`Synthetic ${person.name}`,active:person.active,job_read:true,job_edit:person.job_edit,attachment_read:person.attachment_read,attachment_upload:person.attachment_upload,note_add:true}));
}
const client = createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false}});
check(await client.auth.signInWithPassword({email:'editor@example.test',password}));
const portion = (name,type,product,quantity,unit) => ({id:randomUUID(),name,flooring_type:type,scope:null,dependencies:null,proposed_date:null,supply_only:false,
  materials:[{id:randomUUID(),product,supplier:null,variation:null,quantity,unit}]});
const job = {title:'Synthetic Cedar House',customer_name:'Example Customer',customer_contact:null,site_address:null,po_reference:'TEST-100',scope:'Fictional vinyl and carpet installation',
  portions:[portion('Main floor','Vinyl','SYNTH-VINYL','425.125','sq ft'),portion('Bedroom','Carpet',null,null,null)]};
const id = check(await client.rpc('save_job',{p_id:null,p_version:null,p_data:job}));
check(await client.rpc('add_note',{p_job_id:id,p_body:'Synthetic source checked. Site, supplier and carpet quantity remain unknown.'}));
const bytes = syntheticPdf();
const attachment = check(await client.rpc('begin_attachment',{p_job_id:id,p_filename:'synthetic-intake.pdf',p_size:bytes.length,p_sha256:createHash('sha256').update(bytes).digest('hex')}));
check(await client.storage.from('job-pdfs').upload(`${id}/${attachment}.pdf`,bytes,{contentType:'application/pdf',upsert:false}));
check(await client.rpc('finish_attachment',{p_id:attachment,p_ready:true}));
await writeFile('.local/synthetic-intake.pdf',bytes);
process.stdout.write('Synthetic staff, job, note and private PDF created. Login details and sample PDF are in ignored .local/.\n');
