/** Synthetic Supabase protocol harness. Never imported by production code.
 * Executes the real migration/RPCs/RLS in PostgreSQL (PGlite); only Auth and
 * object transport are emulated. Does not certify hosted Supabase integration.
 */
import { createServer } from 'node:http';
import { readFile, writeFile, mkdir, mkdtemp, rm, stat } from 'node:fs/promises';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { database, asUser, ids } from './database';
import { digest, knownFixtures } from './intake-fixtures';
import type { IntakeSource } from '../../src/lib/intake';

const local = join(process.cwd(), '.local');
const ephemeral = process.env.PMPLUS_SYNTHETIC_EPHEMERAL === '1';
await mkdir(local, { recursive: true });
const dir = ephemeral ? await mkdtemp(join(local, 'synthetic-browser-'))
  : join(local, process.env.PMPLUS_SYNTHETIC_DATA_DIR || 'synthetic-provider');
await mkdir(join(dir, 'objects'), { recursive: true });
const db = await database(join(dir, 'pg'));
// Serialize connections: PGlite has one session, so per-request role changes must not overlap.
let queue = Promise.resolve<unknown>(null);
function serial<T>(work: () => Promise<T>): Promise<T> {
  const result = queue.then(work); queue = result.catch(() => null); return result;
}
const sessions = new Map<string, string>();
const send = (res: import('node:http').ServerResponse, status: number, value: unknown) => {
  res.writeHead(status, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(value));
};
const emails: Record<string, string> = Object.fromEntries(Object.entries(ids).map(([name, id]) => [`${name}@example.test`, id]));
function token(id: string) {
  const part = (x: unknown) => Buffer.from(JSON.stringify(x)).toString('base64url');
  const access = `${part({alg:'HS256',typ:'JWT'})}.${part({sub:id,exp:Math.floor(Date.now()/1000)+3600,role:'authenticated'})}.${part(randomUUID())}`;
  sessions.set(access,id); return access;
}
async function body(req: import('node:http').IncomingMessage) {
  const chunks: Buffer[] = []; for await (const data of req) chunks.push(Buffer.from(data)); return Buffer.concat(chunks);
}
const server = createServer((req,res) => { void serial(async () => {
  const url = new URL(req.url!, 'http://localhost');
  const identity = sessions.get(req.headers.authorization?.replace(/^Bearer /,'') || '') || null;
  try {
    if (url.pathname === '/auth/v1/token') {
      const input = JSON.parse((await body(req)).toString());
      const id = emails[input.email];
      if (!id || input.password !== 'Synthetic-only-2026!') return send(res,400,{msg:'Invalid login credentials',code:'invalid_credentials'});
      return send(res,200,{access_token:token(id),refresh_token:randomUUID(),expires_in:3600,expires_at:Math.floor(Date.now()/1000)+3600,token_type:'bearer',user:{id,email:input.email,aud:'authenticated',app_metadata:{},user_metadata:{},created_at:new Date().toISOString()}});
    }
    if (url.pathname === '/auth/v1/user') {
      if (!identity) return send(res,401,{msg:'Invalid token'});
      return send(res,200,{id:identity,aud:'authenticated',email:Object.keys(emails).find(e => emails[e] === identity),app_metadata:{},user_metadata:{},created_at:new Date().toISOString()});
    }
    if (url.pathname === '/auth/v1/logout') {
      sessions.delete(req.headers.authorization?.replace(/^Bearer /,'') || ''); res.writeHead(204); return res.end();
    }
    const trusted = identity && process.env.PMPLUS_SYNTHETIC_INTAKE === '1' && process.env.PMPLUS_SYNTHETIC_VERIFIER_TOKEN
      && req.headers['x-synthetic-verifier'] === process.env.PMPLUS_SYNTHETIC_VERIFIER_TOKEN;
    if (req.method === 'POST' && (url.pathname === '/synthetic/claim' || url.pathname === '/synthetic/finish')) {
      if (!trusted) return send(res,403,{});
      const args = JSON.parse((await body(req)).toString());
      const claim = url.pathname === '/synthetic/claim';
      const result = await asUser(db,identity,() => db.query<{value:unknown}>(
        claim ? 'select public.claim_intake_extraction($1,$2,$3) as value'
          : 'select public.finish_intake_extraction($1,$2,$3,$4,$5) as value',
        claim ? [args.source,args.operation,args.retry]
          : [args.source,args.version,args.attempt,args.result === null ? null : JSON.stringify(args.result),args.failure],
      ), 'pmplus_intake_extractor');
      return send(res,200,result.rows[0].value);
    }
    if (req.method === 'POST' && (url.pathname === '/synthetic/save-draft' || url.pathname === '/synthetic/review-draft')) {
      if (!trusted) return send(res,403,{});
      const args = JSON.parse((await body(req)).toString());
      const save = url.pathname === '/synthetic/save-draft';
      const result = await asUser(db,identity,() => db.query<{value:number}>(
        save ? 'select public.save_intake_draft($1,$2,$3,$4,$5,$6) as value'
          : 'select public.review_intake_target($1,$2,$3,$4,$5) as value',
        save ? [args.target,args.revision,args.attempt,JSON.stringify(args.draft),JSON.stringify(args.dispositions),args.rows]
          : [args.target,args.revision,JSON.stringify(args.warnings),args.reason,args.wholePdf],
      ), 'pmplus_intake_reviewer');
      return send(res,200,result.rows[0].value);
    }
    const verification = /^\/synthetic\/verify\/([a-f0-9-]{36})$/.exec(url.pathname);
    if (verification && req.method === 'POST') {
      if (!trusted) return send(res,403,{});
      const result = await asUser(db,identity,() => db.query<IntakeSource>('select * from intake_sources where id=$1',[verification[1]]));
      const source = result.rows[0];
      if (!source) return send(res,403,{});
      const disk = join(dir,'objects',source.object_key.replaceAll('/','_'));
      const file = await stat(disk).catch((error: NodeJS.ErrnoException) => {
        if (error.code === 'ENOENT') return null;
        throw error;
      });
      if (!file) return send(res,409,{});
      if (file.size !== source.byte_size || file.size > 20971520) return send(res,422,{});
      const hash = digest(await readFile(disk));
      const fixture = knownFixtures.get(hash);
      if (hash !== source.sha256 || !fixture) return send(res,422,{});
      await asUser(db,identity,() => db.query('select public.verify_intake($1,$2,$3,$4,$5,$6)',
        [source.id,source.version,source.object_key,file.size,hash,fixture.pages]), 'pmplus_intake_verifier');
      return send(res,200,{});
    }
    if (url.pathname.startsWith('/rest/v1/rpc/') && req.method === 'POST') {
      const fn = url.pathname.split('/').pop()!;
      const args = JSON.parse((await body(req)).toString());
      const names: Record<string,string[]> = { save_job:['p_id','p_version','p_data'],add_note:['p_job_id','p_body'],begin_attachment:['p_job_id','p_filename','p_size','p_sha256'],finish_attachment:['p_id','p_ready'],begin_intake:['p_operation','p_filename','p_size','p_sha256'],
        add_intake_target:['p_source','p_operation','p_confirmed'], intake_targets_for_source:['p_source'],
        intake_warnings:['p_target'], publish_intake_target:['p_target','p_revision'],
        intake_job_pdfs:['p_job'], intake_link_pdf:['p_link'] };
      if (!names[fn]) return send(res,404,{code:'PGRST202'});
      const values = names[fn].map(k => typeof args[k] === 'object' && args[k] !== null ? JSON.stringify(args[k]) : args[k]);
      const result = await asUser(db,identity,() => db.query<{value:unknown}>(`select public.${fn}(${values.map((_,i) => `$${i+1}`).join(',')}) as value`,values));
      return send(res,200,result.rows[0].value);
    }
    if (url.pathname.startsWith('/rest/v1/') && req.method === 'GET') {
      const table = url.pathname.split('/').pop()!;
      if (!['staff','jobs','attachments','intake_sources','intake_targets','intake_attempts'].includes(table)) return send(res,404,{});
      const conditions: string[] = []; const params: unknown[] = [];
      for (const [key,value] of url.searchParams) {
        if (['id','state','job_id','uploaded_by','source_id','sha256'].includes(key) && /^(eq|neq)\./.test(value)) {
          const [operator, ...parts] = value.split('.');
          params.push(parts.join('.'));
          conditions.push(`${key}${operator === 'eq' ? '=' : '<>'}$${params.length}`);
        }
        if (key === 'verified_at' && value === 'not.is.null') conditions.push('verified_at is not null');
      }
      const result = await asUser(db,identity,async () => {
        const order = /^(created_at|updated_at|started_at)\.(asc|desc)$/.exec(url.searchParams.get('order') || '');
        const limit = /^\d+$/.test(url.searchParams.get('limit') || '') ? ` limit ${Number(url.searchParams.get('limit'))}` : '';
        const where = conditions.length ? ` where ${conditions.join(' and ')}` : '';
        const sorted = order ? ` order by ${order[1]} ${order[2]}` : '';
        const found = await db.query<Record<string,unknown>>(`select * from ${table}${where}${sorted}${limit}`,params);
        if (table === 'jobs' && url.searchParams.get('select')?.includes('portions')) {
          for (const job of found.rows) {
            const parts = await db.query<Record<string,unknown>>('select * from portions where job_id=$1 order by position',[job.id]);
            for (const part of parts.rows) part.materials = (await db.query('select * from materials where portion_id=$1 order by position',[part.id])).rows;
            job.portions = parts.rows; job.notes = (await db.query('select * from notes where job_id=$1 order by created_at',[job.id])).rows;
          }
        }
        // Honor flat projections so API summary tests cannot pass with omitted fields.
        const selected = url.searchParams.get('select');
        if (selected && selected !== '*' && !selected.includes('(')) {
          const fields = selected.split(',');
          for (const row of found.rows) for (const key of Object.keys(row)) if (!fields.includes(key)) delete row[key];
        }
        return found;
      });
      if (req.headers.accept?.includes('application/vnd.pgrst.object+json')) {
        if (result.rows.length !== 1) return send(res,406,{code:'PGRST116',message:'No row'});
        return send(res,200,result.rows[0]);
      }
      return send(res,200,result.rows);
    }
    if (url.pathname.startsWith('/storage/v1/object/')) {
      const parts = url.pathname.replace('/storage/v1/object/','').replace(/^authenticated\//,'').split('/');
      const bucket = parts.shift(); const key = decodeURIComponent(parts.join('/'));
      if (bucket !== 'job-pdfs' || !/^(?:intake|[a-f0-9-]+)\/[a-f0-9-]+\.pdf$/.test(key)) return send(res,404,{statusCode:'404',error:'Not found'});
      const disk = join(dir,'objects',key.replaceAll('/','_'));
      if (req.method === 'POST') {
        const bytes = await body(req);
        await asUser(db,identity,() => db.query('insert into storage.objects(bucket_id,name,metadata) values($1,$2,$3)',[bucket,key,JSON.stringify({size:bytes.length})]));
        await writeFile(disk,bytes); return send(res,200,{Key:`${bucket}/${key}`,Id:randomUUID()});
      }
      if (req.method === 'GET') {
        const allowed = await asUser(db,identity,() => db.query('select * from storage.objects where bucket_id=$1 and name=$2',[bucket,key]));
        if (!allowed.rows.length) return send(res,404,{statusCode:'404',error:'Not found',message:'Not found'});
        const bytes = await readFile(disk); res.writeHead(200,{'Content-Type':'application/pdf'}); return res.end(bytes);
      }
    }
    send(res,404,{error:'Synthetic provider endpoint not found'});
  } catch (error) {
    const value = error as {code?:string,message?:string};
    // Fail fast instead of hiding a hosted retry loop behind the app's 40001 mapping.
    if (value.code === '40001') return send(res,503,{code:'TEST_TRANSIENT_SQLSTATE',message:'Do not use a retryable SQLSTATE for a deterministic business conflict.'});
    send(res,value.code === 'PT409' ? 409 : value.code === '42501' ? 403 : 400,{code:value.code || 'TEST_ERROR',message:value.message || 'Test operation failed'});
  }
}); });
server.listen(54329,'127.0.0.1',() => process.stdout.write('Synthetic test provider ready on 127.0.0.1:54329\n'));
let closing = false;
async function close() {
  if (closing) return;
  closing = true;
  server.close();
  await queue;
  await db.close();
  if (ephemeral) await rm(dir,{recursive:true,force:true});
  process.exit(0);
}
process.on('SIGINT',close); process.on('SIGTERM',close);
