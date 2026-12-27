import assert from 'node:assert/strict';
import { test } from 'node:test';
import { randomUUID } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { asUser, database, ids, jacket } from './support/database';
import { digest, salesFixture } from './support/intake-fixtures';
import type { IntakeSource, IntakeTarget } from '../src/lib/intake';

test('PDF-02A upgrades a populated jacket and shares pending intake only with authorized staff', async () => {
  const db = await database(undefined, '202612230005_stable_jacket_identity.sql');
  try {
    const payload = jacket();
    const saved = await asUser(db,ids.editor,() => db.query<{id:string}>(
      'select save_job(null,null,$1) as id', [JSON.stringify(payload)]));
    const job = saved.rows[0].id;
    const hash = digest(salesFixture);
    const legacy = await asUser(db,ids.editor,() => db.query<{id:string}>(
      'select begin_attachment($1,$2,$3,$4) as id',[job,'legacy.pdf',salesFixture.length,hash]));
    const key = `${job}/${legacy.rows[0].id}.pdf`;
    await asUser(db,ids.editor,async () => {
      await db.query('insert into storage.objects(bucket_id,name,metadata) values ($1,$2,$3)',
        ['job-pdfs',key,JSON.stringify({size:salesFixture.length})]);
      await db.query('select finish_attachment($1,true)',[legacy.rows[0].id]);
    });

    for (const migration of [
      '202612230006_pdf_intake_sources.sql', '202612230007_pdf_intake_extraction.sql', '202612230008_pdf_intake_review.sql',
    ]) await db.exec(await readFile(`supabase/migrations/${migration}`,'utf8'));
    const operation = randomUUID();
    const begin = (id: string, name = 'synthetic.pdf') => asUser(db,id,() => db.query<{id:string}>(
      'select begin_intake($1,$2,$3,$4) as id', [operation,name,salesFixture.length,hash]));
    const source = (await begin(ids.editor)).rows[0].id;
    assert.equal((await begin(ids.editor)).rows[0].id, source);
    assert.notEqual((await begin(ids.editor2)).rows[0].id, source);
    await assert.rejects(begin(ids.editor, 'different.pdf'), { code:'PT409' });

    const object = `intake/${source}.pdf`;
    const insert = (id: string, name: string) => asUser(db,id,() => db.query(
      'insert into storage.objects(bucket_id,name,metadata) values ($1,$2,$3)',
      ['job-pdfs',name,JSON.stringify({size:salesFixture.length})]));
    await assert.rejects(insert(ids.editor, `intake/${randomUUID()}.pdf`), {code:'42501'});
    const verifierArguments = [source,1,object,salesFixture.length,hash,2];
    const verifySql = 'select verify_intake($1,$2,$3,$4,$5,$6)';
    const verify = (args: unknown[] = verifierArguments) =>
      asUser(db, ids.editor2, () => db.query(verifySql,args), 'pmplus_intake_verifier');
    await assert.rejects(asUser(db,ids.editor,() => db.query(verifySql,verifierArguments)), {code:'42501'});
    await assert.rejects(verify(), {code:'22023'});
    await insert(ids.editor2, object);
    for (const id of [ids.reviewer, ids.noPdf, ids.disabled]) {
      assert.deepEqual((await asUser(db,id,() => db.query('select id from intake_sources'))).rows, []);
      assert.deepEqual((await asUser(db,id,() => db.query('select id from intake_targets'))).rows, []);
      assert.deepEqual((await asUser(db,id,() => db.query('select id from storage.objects where name=$1',[object]))).rows, []);
      await assert.rejects(begin(id), { code:'42501' });
    }
    await assert.rejects(asUser(db,null,() => db.query('select * from intake_sources')), {code:'42501'});
    await assert.rejects(asUser(db,ids.editor,() => db.query('update intake_sources set pages=2')), {code:'42501'});
    await db.exec('grant update, delete on storage.objects to authenticated');
    assert.deepEqual((await asUser(db,ids.editor,() => db.query('delete from storage.objects where name=$1 returning id',[object]))).rows, []);
    await assert.rejects(asUser(db,ids.editor2,() => db.query('select * from jobs'), 'pmplus_intake_verifier'), {code:'42501'});
    for (const [index, value] of [[1, 2], [2, key], [3, salesFixture.length - 1], [4, '0'.repeat(64)], [5, 21]] as const) {
      const invalid = [...verifierArguments];
      invalid[index] = value;
      await assert.rejects(verify(invalid), {code:'22023'});
    }
    await verify();
    await verify();
    const verified = await asUser(db,ids.editor,() => db.query<IntakeSource>('select * from intake_sources where id=$1',[source]));
    assert.equal(verified.rows[0].uploaded_by, ids.editor);
    assert.equal(verified.rows[0].verified_by, ids.editor2);
    assert.equal(verified.rows[0].pages, 2);
    const targets = await asUser(db,ids.editor,() => db.query<IntakeTarget>('select * from intake_targets where source_id=$1',[source]));
    assert.equal(targets.rows.length, 1);
    assert.equal(targets.rows[0].created_by, ids.editor2);
    assert.equal(targets.rows[0].revision, 1);
    await assert.rejects(asUser(db,ids.editor,() => db.query('update intake_targets set revision=2')), {code:'42501'});
    await assert.rejects(asUser(db,ids.editor,() => db.query('select lock_intake_target($1,1)',[targets.rows[0].id])), {code:'42501'});
    await assert.rejects(insert(ids.editor, object), {code:'42501'});

    assert.deepEqual((await db.query<{id:string}>('select id from portions where job_id=$1 order by position',[job])).rows.map(row => row.id),
      payload.portions.map(part => part.id));
    assert.equal((await asUser(db,ids.reviewer,() => db.query('select id from storage.objects where name=$1',[key]))).rows.length, 1);
  } finally { await db.close(); }
});
