import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { asUser, database, ids, jacket } from './support/database';
import { digest, salesFixture } from './support/intake-fixtures';

test('PDF-02C publication enforces review revisions, duplicate checks, identity and transaction rollback', async () => {
  const db = await database();
  try {
    const args = [randomUUID(),'review.pdf',salesFixture.length,digest(salesFixture)];
    const begun = await asUser(db,ids.editor,() => db.query<{id:string}>('select begin_intake($1,$2,$3,$4) id',args));
    const source = begun.rows[0].id;
    const object = `intake/${source}.pdf`;
    await asUser(db,ids.editor,() => db.query('insert into storage.objects(bucket_id,name,metadata) values ($1,$2,$3)',
      ['job-pdfs',object,JSON.stringify({size:salesFixture.length})]));
    await asUser(db,ids.editor,() => db.query('select verify_intake($1,1,$2,$3,$4,2)',[source,object,args[2],args[3]]),'pmplus_intake_verifier');
    const first = (await db.query<{id:string}>('select id from intake_targets where source_id=$1',[source])).rows[0].id;
    const operation = randomUUID();
    const add = async (confirmed: boolean) => (await asUser(db,ids.editor2,() =>
      db.query<{id:string}>('select add_intake_target($1,$2,$3) id',[source,operation,confirmed]))).rows[0].id;
    await assert.rejects(add(false), {code:'22023'});
    const second = await add(true);
    assert.equal(await add(true),second);
    assert.notEqual(second,first);

    const one = jacket();
    const two = jacket();
    const user = ids.editor2;
    const save = async (target: string, revision: number, data: ReturnType<typeof jacket>) =>
      (await asUser(db,user,() => db.query<{revision:number}>('select save_intake_draft($1,$2,null,$3,$4,$5) revision',
        [target,revision,JSON.stringify({data}),JSON.stringify({}),[]]),'pmplus_intake_reviewer')).rows[0].revision;
    const approve = async (target: string, revision: number, warnings = '[]') =>
      (await asUser(db,ids.editor,() => db.query<{revision:number}>('select review_intake_target($1,$2,$3,null,true) revision',
        [target,revision,warnings]),'pmplus_intake_reviewer')).rows[0].revision;
    const publish = async (target: string, revision: number) =>
      (await asUser(db,user,() => db.query<{id:string}>('select publish_intake_target($1,$2) id',[target,revision]))).rows[0].id;
    const warning = async (target: string) => (await asUser(db,user,() =>
      db.query<{value:unknown}>('select intake_warnings($1) value',[target]))).rows[0].value;

    const saved = await save(first,1,one);
    await assert.rejects(save(first,1,one), {code:'PT409'});
    await assert.rejects(publish(first,saved), {code:'PT409'});
    await assert.rejects(asUser(db,user,() => db.query('select review_intake_target($1,$2,$3,null,true)',[first,saved,'[]'])),{code:'42501'});
    const reviewed = await approve(first,saved);
    await assert.rejects(publish(first,saved), {code:'PT409'});
    await assert.rejects(save(second,1,one), {code:'22023'});

    // A competing saved draft adds a new reference warning after the first review.
    const secondSaved = await save(second,1,two);
    await assert.rejects(publish(first,reviewed), {code:'PT409'});
    const reviewedAgain = await approve(first,reviewed,JSON.stringify(await warning(first)));
    const firstJob = await publish(first,reviewedAgain);
    assert.equal(await publish(first,reviewedAgain),firstJob);
    await assert.rejects(save(first,reviewedAgain,one), {code:'PT409'});
    const secondReviewed = await approve(second,secondSaved,JSON.stringify(await warning(second)));

    // Simulate a link write failure after save_job has run inside the publication.
    await db.exec(`create function test_support.reject_intake_link() returns trigger language plpgsql as
      $$ begin raise exception 'Synthetic link failure'; end $$;
      create trigger reject_intake_link before insert on intake_publications
        for each row execute function test_support.reject_intake_link()`);
    await assert.rejects(publish(second,secondReviewed), /Synthetic link failure/);
    assert.equal((await db.query('select id from jobs')).rows.length,1);
    assert.equal((await db.query("select id from audit_events where action='intake.published'")).rows.length,1);
    await db.exec('drop trigger reject_intake_link on intake_publications');
    const secondJob = await publish(second,secondReviewed);
    assert.notEqual(secondJob,firstJob);
    const linked = await db.query<{job_id:string,reviewed_by:string,published_by:string,source_id:string}>('select * from intake_publications');
    assert.deepEqual(new Set(linked.rows.map(row => row.job_id)),new Set([firstJob,secondJob]));
    assert.ok(linked.rows.every(row => row.source_id === source && row.reviewed_by === ids.editor && row.published_by === user));

    assert.equal((await asUser(db,ids.reviewer,() => db.query('select id from storage.objects where name=$1',[object]))).rows.length,1);
    assert.equal((await asUser(db,ids.reviewer,() => db.query('select id from intake_sources'))).rows.length,0);
    assert.equal((await asUser(db,ids.noPdf,() => db.query('select id from storage.objects where name=$1',[object]))).rows.length,0);
    assert.equal((await asUser(db,ids.disabled,() => db.query('select id from storage.objects where name=$1',[object]))).rows.length,0);
  } finally { await db.close(); }
});
