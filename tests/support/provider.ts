/** Synthetic Supabase protocol harness. Never imported by production code.
 * Executes the real migration/RPCs/RLS in PostgreSQL (PGlite); only Auth and
 * object transport are emulated. Does not certify hosted Supabase integration.
 */
import { createServer } from 'node:http';
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { database, asUser, ids } from './database';

const dir = join(process.cwd(), '.local', 'synthetic-provider');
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
    if (url.pathname.startsWith('/rest/v1/rpc/') && req.method === 'POST') {
      const fn = url.pathname.split('/').pop()!;
      const args = JSON.parse((await body(req)).toString());
      const names: Record<string,string[]> = { save_job:['p_id','p_version','p_data'],add_note:['p_job_id','p_body'],begin_attachment:['p_job_id','p_filename','p_size','p_sha256'],finish_attachment:['p_id','p_ready'] };
      if (!names[fn]) return send(res,404,{});
      const values = names[fn].map(k => typeof args[k] === 'object' && args[k] !== null ? JSON.stringify(args[k]) : args[k]);
      const result = await asUser(db,identity,() => db.query<{value:unknown}>(`select public.${fn}(${values.map((_,i) => `$${i+1}`).join(',')}) as value`,values));
      return send(res,200,result.rows[0].value);
    }
    if (url.pathname.startsWith('/rest/v1/') && req.method === 'GET') {
      const table = url.pathname.split('/').pop()!;
      if (!['staff','jobs','attachments'].includes(table)) return send(res,404,{});
      const conditions: string[] = []; const params: unknown[] = [];
      for (const [key,value] of url.searchParams) {
        if (['id','state','job_id','uploaded_by'].includes(key) && value.startsWith('eq.')) { params.push(value.slice(3)); conditions.push(`${key}=$${params.length}`); }
      }
      const result = await asUser(db,identity,async () => {
        const found = await db.query<Record<string,unknown>>(`select * from ${table}${conditions.length ? ` where ${conditions.join(' and ')}` : ''}`,params);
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
      if (bucket !== 'job-pdfs' || !/^[a-f0-9-]+\/[a-f0-9-]+\.pdf$/.test(key)) return send(res,404,{statusCode:'404',error:'Not found'});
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
    send(res,value.code === 'PT409' ? 409 : 400,{code:value.code || 'TEST_ERROR',message:value.message || 'Test operation failed'});
  }
}); });
server.listen(54329,'127.0.0.1',() => process.stdout.write('Synthetic test provider ready on 127.0.0.1:54329\n'));
async function close() { server.close(); await db.close(); process.exit(0); }
process.on('SIGINT',close); process.on('SIGTERM',close);
