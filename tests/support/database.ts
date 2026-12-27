import { PGlite } from '@electric-sql/pglite';
import { readFile, readdir } from 'node:fs/promises';

export const ids = {
  editor: '11111111-1111-4111-8111-111111111111',
  editor2: '55555555-5555-4555-8555-555555555555',
  reviewer: '22222222-2222-4222-8222-222222222222',
  noPdf: '33333333-3333-4333-8333-333333333333',
  disabled: '44444444-4444-4444-8444-444444444444',
};
export async function database(path?: string, throughMigration?: string) {
  const db = new PGlite(path);
  const exists = await db.query("select to_regclass('public.jobs') as name");
  const fresh = !(exists.rows[0] as {name: string | null}).name;
  // Minimal Supabase-owned schemas. Application migration is loaded unchanged.
  if (fresh) await db.exec(`
    create role anon nologin; create role authenticated nologin;
    create schema auth; create table auth.users(id uuid primary key);
    create function auth.uid() returns uuid language sql stable as
      $$ select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
    grant usage on schema public, auth to authenticated, anon;
    grant execute on function auth.uid() to authenticated, anon;
    create schema storage;
    create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
    create table storage.objects(id uuid primary key default gen_random_uuid(),bucket_id text,name text,metadata jsonb,unique(bucket_id,name));
    alter table storage.objects enable row level security;
    grant usage on schema storage to authenticated, anon;
    grant select,insert on storage.objects to authenticated,anon;
    alter default privileges in schema public grant all on tables to anon,authenticated;
    alter default privileges in schema public grant all on sequences to anon,authenticated;
    alter default privileges in schema public grant all on functions to anon,authenticated;
  `);
  await db.exec('create schema if not exists test_support; create table if not exists test_support.migrations(name text primary key)');
  // Upgrade an older local harness without reapplying its existing base schema.
  if (!fresh) await db.query("insert into test_support.migrations values('202610260001_job_jacket.sql') on conflict do nothing");
  for (const name of (await readdir('supabase/migrations')).filter(n => n.endsWith('.sql') && (!throughMigration || n <= throughMigration)).sort()) {
    if ((await db.query('select name from test_support.migrations where name=$1',[name])).rows.length) continue;
    await db.exec(await readFile(`supabase/migrations/${name}`, 'utf8'));
    await db.query('insert into test_support.migrations values($1)',[name]);
  }
  for (const [name, id] of Object.entries(ids)) {
    await db.query('insert into auth.users(id) values($1) on conflict do nothing', [id]);
    await db.query(`insert into staff(id,display_name,active,job_read,job_edit,attachment_read,attachment_upload,note_add)
      values($1,$2,$3,true,$4,$5,$4,true) on conflict do nothing`, [id, `Synthetic ${name}`, name !== 'disabled', name === 'editor' || name === 'editor2', name !== 'noPdf']);
  }
  return db;
}
export async function asUser<T>(db: PGlite, id: string | null, work: () => Promise<T>, role?: 'pmplus_intake_verifier' | 'pmplus_intake_extractor' | 'pmplus_intake_reviewer') {
  await db.exec(`set role ${role ?? (id ? 'authenticated' : 'anon')}`);
  await db.query("select set_config('request.jwt.claim.sub',$1,false)", [id || '']);
  try { return await work(); } finally { await db.exec('reset role'); }
}
export function jacket() {
  return {
    title: 'Synthetic Cedar House', customer_name: 'Example Customer', customer_contact: null, site_address: null,
    po_reference: 'SYNTHETIC-100', scope: 'Synthetic vinyl and carpet installation',
    portions: [
      { id: crypto.randomUUID(), name: 'Main floor', flooring_type: 'Vinyl', scope: null, dependencies: null, proposed_date: null, supply_only: false,
        materials: [{ id: crypto.randomUUID(), product: 'SYNTH-VINYL', supplier: null, variation: 'Example oak', quantity: '425.1250', unit: 'sq ft' }] },
      { id: crypto.randomUUID(), name: 'Bedroom', flooring_type: 'Carpet', scope: null, dependencies: 'None (synthetic)', proposed_date: null, supply_only: false,
        materials: [{ id: crypto.randomUUID(), product: null, supplier: null, variation: null, quantity: null, unit: null }] },
    ],
  };
}
