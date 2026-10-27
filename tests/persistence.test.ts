import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { database, asUser, ids, jacket } from './support/database';

test('shared job survives database restart; stale edits fail atomically; notes preserve actor', async () => {
  const path = await mkdtemp(join(tmpdir(), 'pmplus-pg-'));
  let db = await database(path);
  try {
    const input = jacket();
    const result = await asUser(db, ids.editor, () => db.query<{id: string}>('select save_job(null,null,$1::jsonb) id', [JSON.stringify(input)]));
    const id = result.rows[0].id;
    await asUser(db, ids.editor, () => db.query('select add_note($1,$2)', [id,'Synthetic intake checked; site address unknown.']));
    await db.close(); db = await database(path);
    const saved = await asUser(db, ids.reviewer, () => db.query<{title: string, customer_contact: null, version: number}>('select * from jobs where id=$1', [id]));
    assert.equal(saved.rows[0].title, input.title); assert.equal(saved.rows[0].customer_contact, null);
    assert.equal((await asUser(db, ids.reviewer, () => db.query('select * from portions'))).rows.length, 2);
    const notes = await asUser(db, ids.reviewer, () => db.query<{author_id: string, author_name: string}>('select * from notes'));
    assert.equal(notes.rows[0].author_id, ids.editor); assert.equal(notes.rows[0].author_name, 'Synthetic editor');
    await asUser(db, ids.editor, () => db.query('select save_job($1,1,$2)', [id,JSON.stringify({...input,title:'New shared title'})]));
    await assert.rejects(asUser(db, ids.editor, () => db.query('select save_job($1,1,$2)', [id,JSON.stringify(input)])), /Another person saved/);
    assert.equal((await db.query<{title: string}>('select title from jobs')).rows[0].title,'New shared title');
    assert.equal((await db.query('select * from audit_events where action=$1',['job.updated'])).rows.length, 1);
    // Unknown units cannot quietly attach a known quantity, including direct RPC use.
    const invalid = structuredClone(input); invalid.portions[0].materials[0].unit = null as unknown as string;
    await assert.rejects(asUser(db, ids.editor, () => db.query('select save_job($1,2,$2)',[id,JSON.stringify(invalid)])));
    assert.equal((await db.query<{version: number}>('select version from jobs')).rows[0].version, 2);
    await assert.rejects(asUser(db, ids.reviewer, () => db.query('select save_job(null,null,$1)',[JSON.stringify(input)])), /Access denied/);
    await assert.rejects(asUser(db, ids.editor, () => db.query('update staff set job_edit=true')), /permission denied/);
    await assert.rejects(asUser(db, ids.editor, () => db.query('truncate notes')), /permission denied/);
    await assert.rejects(asUser(db, ids.editor, () => db.query("select nextval('audit_events_id_seq')")), /permission denied/);
    await assert.rejects(asUser(db, null, () => db.query('select * from jobs')), /permission denied/);
    assert.equal((await asUser(db, ids.disabled, () => db.query('select * from jobs'))).rows.length,0);
  } finally { await db.close(); await rm(path, {recursive:true,force:true}); }
});

test('private PDF object policies, immutable bytes, pending recovery and immediate disabling', async () => {
  const db = await database();
  try {
    const job = await asUser(db,ids.editor,() => db.query<{id:string}>('select save_job(null,null,$1) id',[JSON.stringify(jacket())]));
    const jobId = job.rows[0].id;
    const begun = await asUser(db,ids.editor,() => db.query<{id:string}>('select begin_attachment($1,$2,42,$3) id',[jobId,'synthetic.pdf','a'.repeat(64)]));
    const id = begun.rows[0].id; const key = `${jobId}/${id}.pdf`;
    await assert.rejects(asUser(db,ids.editor,() => db.query('select finish_attachment($1,true)',[id])), /Upload incomplete/);
    await asUser(db,ids.editor,() => db.query("insert into storage.objects(bucket_id,name,metadata) values('job-pdfs',$1,'{\"size\":42}')",[key]));
    assert.equal((await asUser(db,ids.reviewer,() => db.query('select * from storage.objects'))).rows.length,0,'reviewer cannot read pending bytes');
    await asUser(db,ids.editor,() => db.query('select finish_attachment($1,true)',[id]));
    assert.equal((await asUser(db,ids.reviewer,() => db.query('select * from storage.objects'))).rows.length,1);
    assert.equal((await asUser(db,ids.noPdf,() => db.query('select * from attachments'))).rows.length,0);
    assert.equal((await asUser(db,ids.noPdf,() => db.query('select * from storage.objects'))).rows.length,0);
    assert.equal((await asUser(db,null,() => db.query('select * from storage.objects'))).rows.length,0);
    await assert.rejects(asUser(db,ids.reviewer,() => db.query('select begin_attachment($1,$2,42,$3)',[jobId,'other.pdf','b'.repeat(64)])),/Access denied/);
    await assert.rejects(asUser(db,ids.editor,() => db.query("insert into storage.objects(bucket_id,name) values('job-pdfs','arbitrary.pdf')")),/row-level security/);
    await assert.rejects(asUser(db,ids.editor,() => db.query("update storage.objects set name='replacement'")),/permission denied/);
    await db.query('update staff set active=false where id=$1',[ids.reviewer]);
    assert.equal((await asUser(db,ids.reviewer,() => db.query('select * from storage.objects'))).rows.length,0,'existing identity immediately loses access');
    await assert.rejects(asUser(db,ids.editor,() => db.query('select finish_attachment($1,false)',[id])), /not pending/);
    const pending = await asUser(db,ids.editor,() => db.query<{id:string}>('select begin_attachment($1,$2,42,$3) id',[jobId,'interrupted.pdf','c'.repeat(64)]));
    await asUser(db,ids.editor,() => db.query('select finish_attachment($1,false)',[pending.rows[0].id]));
    assert.equal((await db.query<{state:string}>('select state from attachments where id=$1',[pending.rows[0].id])).rows[0].state,'failed');
    assert.equal((await db.query<{public:boolean}>('select public from storage.buckets')).rows[0].public,false);
  } finally { await db.close(); }
});
