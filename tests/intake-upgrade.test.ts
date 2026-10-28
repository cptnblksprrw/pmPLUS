import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { database, asUser, ids, jacket } from './support/database';
import { saveSchema } from '../src/lib/model';

test('populated 001/002 upgrade preserves the jacket and access; new fields survive restart and older saves', async () => {
  const path = await mkdtemp(join(tmpdir(), 'pmplus-intake-pg-'));
  let db = await database(path, '202610260002_explicit_client_grants.sql');
  try {
    const legacy = {...jacket(), po_reference: '030000-SYNTH'};
    const id = (await asUser(db, ids.editor, () => db.query<{id: string}>('select save_job(null,null,$1) id', [JSON.stringify(legacy)]))).rows[0].id;
    await asUser(db, ids.editor, () => db.query('select add_note($1,$2)', [id, 'Synthetic source checked, page 1. Site unknown.']));
    const attachmentId = (await asUser(db, ids.editor, () => db.query<{id: string}>('select begin_attachment($1,$2,42,$3) id', [id, 'synthetic.pdf', 'a'.repeat(64)]))).rows[0].id;
    await asUser(db, ids.editor, () => db.query("insert into storage.objects(bucket_id,name,metadata) values('job-pdfs',$1,'{\"size\":42}')", [`${id}/${attachmentId}.pdf`]));
    await asUser(db, ids.editor, () => db.query('select finish_attachment($1,true)', [attachmentId]));
    const beforeJob = (await db.query('select * from jobs where id=$1', [id])).rows[0];
    const tables = ['portions', 'materials', 'notes', 'attachments', 'audit_events', 'storage.objects'];
    const before = await Promise.all(tables.map(table => db.query(`select * from ${table} order by id`)));
    await db.close(); db = await database(path, '202610270003_intake_references.sql');
    const upgraded = (await asUser(db, ids.reviewer, () => db.query('select * from jobs where id=$1', [id]))).rows[0] as Record<string, unknown>;
    const {proposal_reference, design_associate, ...unchanged} = upgraded;
    assert.equal(proposal_reference, null); assert.equal(design_associate, null);
    assert.deepEqual(unchanged, beforeJob);
    for (let i=0; i<tables.length; i++) assert.deepEqual((await db.query(`select * from ${tables[i]} order by id`)).rows, before[i].rows);
    assert.equal((await asUser(db, ids.noPdf, () => db.query('select * from attachments'))).rows.length, 0);
    await assert.rejects(asUser(db, ids.editor, () => db.query("update jobs set proposal_reference='forged'")), /permission denied/);
    await assert.rejects(asUser(db, ids.reviewer, () => db.query('select save_job($1,1,$2)', [id, JSON.stringify(legacy)])), /Access denied/);
    await assert.rejects(asUser(db, null, () => db.query('select save_job($1,1,$2)', [id, JSON.stringify(legacy)])), /permission denied/);

    const input = {...legacy, proposal_reference: ' 0007-SYNTH-PN ', design_associate: ' Synthetic Riley '};
    const save = async (version: number, data: unknown) => {
      // Use the production parser before SQL, catching accidental missing-key defaults.
      const parsed = saveSchema.parse({id, version, data});
      return asUser(db, ids.editor, () => db.query('select save_job($1,$2,$3)', [id, version, JSON.stringify(parsed.data)]));
    };
    await save(1, input);
    await db.close(); db = await database(path);
    const read = async () => (await asUser(db, ids.reviewer, () => db.query<{proposal_reference: string | null; design_associate: string | null; po_reference: string; version: number}>('select proposal_reference,design_associate,po_reference,version from jobs where id=$1', [id]))).rows[0];
    assert.deepEqual(await read(), {proposal_reference:'0007-SYNTH-PN',design_associate:'Synthetic Riley',po_reference:'030000-SYNTH',version:2});
    await save(2, {...legacy, title:'Synthetic legacy form edit'});
    assert.equal((await read()).proposal_reference, '0007-SYNTH-PN');
    assert.equal((await read()).design_associate, 'Synthetic Riley');
    const audit = (await db.query<{actor_id: string; before_data: Record<string, unknown>; after_data: Record<string, unknown>}>("select actor_id,before_data,after_data from audit_events where action='job.updated' order by id desc limit 1")).rows[0];
    assert.equal(audit.actor_id, ids.editor);
    assert.equal(audit.before_data.proposal_reference, '0007-SYNTH-PN');
    assert.equal(audit.after_data.proposal_reference, '0007-SYNTH-PN');
    assert.equal(audit.after_data.design_associate, 'Synthetic Riley');
    await assert.rejects(save(2, {...input, proposal_reference:'stale'}), {code:'PT409', message:'Another person saved this job. Reload and review their changes.'});

    // Direct RPC clients cannot bypass types/bounds, and failed saves are atomic.
    for (const invalid of [{proposal_reference: 42}, {design_associate: []}, {proposal_reference:'x'.repeat(161)}, {design_associate:'x'.repeat(301)}]) {
      await assert.rejects(asUser(db, ids.editor, () => db.query('select save_job($1,3,$2)', [id, JSON.stringify({...legacy, ...invalid})])));
      assert.equal((await read()).version, 3);
      assert.equal((await read()).proposal_reference, '0007-SYNTH-PN');
    }
    await save(3, {...legacy, proposal_reference:null});
    assert.equal((await read()).proposal_reference, null);
    assert.equal((await read()).design_associate, 'Synthetic Riley');
    await save(4, {...legacy, design_associate:' '});
    assert.equal((await read()).design_associate, null);
    await save(5, input);
    assert.equal((await read()).proposal_reference, '0007-SYNTH-PN');
    // No prefix or uniqueness constraints; old/new callers can still create jobs.
    const duplicate = {...jacket(), proposal_reference:'0007-SYNTH-PN', po_reference:'030000-SYNTH', design_associate:null};
    await asUser(db, ids.editor, () => db.query('select save_job(null,null,$1)', [JSON.stringify(duplicate)]));
    const unnumbered = {...jacket(), po_reference:null};
    await asUser(db, ids.editor, () => db.query('select save_job(null,null,$1)', [JSON.stringify(unnumbered)]));
  } finally { await db.close(); await rm(path, {recursive:true, force:true}); }
});
