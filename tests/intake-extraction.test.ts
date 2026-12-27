import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { test } from 'node:test';
import { validateCandidates, type Candidates, type ExtractionAttempt } from '../src/lib/intake-candidates';
import { simulateExtraction } from '../src/lib/server/synthetic-extraction';
import { asUser, database, ids } from './support/database';
import { digest, salesFixture } from './support/intake-fixtures';

const hash = digest(salesFixture);
const binding = (): Pick<Candidates, 'sourceId' | 'sourceVersion' | 'attemptId' | 'pageCount'> => ({ sourceId: randomUUID(), sourceVersion: 1 as const, attemptId: randomUUID(), pageCount: 2 });
function validResult(expected: ReturnType<typeof binding>) {
  const response = simulateExtraction(hash, expected, 0);
  assert.ok('result' in response);
  return response.result;
}

test('PDF-02B candidate contract rejects extra keys, bound violations and invalid provenance', () => {
  const expected = binding();
  const valid = validResult(expected);
  assert.deepEqual(validateCandidates(valid, expected), valid);
  assert.equal(valid.job.po_reference.status === 'proposed' && valid.job.po_reference.value, '0300142');
  assert.equal(valid.job.proposal_reference.status === 'proposed' && valid.job.proposal_reference.value, '0000175');
  assert.equal(valid.job.site_address.status, 'ambiguous');
  assert.equal(valid.rows[0].sku.status, 'unknown');
  assert.equal(valid.rows[2].classification, 'work_charge');
  assert.equal(valid.portions[0].proposed_date.status, 'unknown');
  assert.equal(valid.portions[0].supply_only.status, 'unknown');
  const corruptions: Array<(result: Candidates) => unknown> = [
    result => ({ ...result, raw_prices: ['42.00'] }),
    result => ({ ...result, sourceId: randomUUID() }),
    result => ({ ...result, attemptId: randomUUID() }),
    result => ({ ...result, pageCount: 3 }),
    result => ({ ...result, job: { ...result.job, payment_date: '2026-12-23' } }),
    result => ({ ...result, job: { ...result.job, scope: {status:'unknown',value:'made up'} } }),
    result => ({ ...result, job: { ...result.job, title: {status:'proposed',value:'Title',source:{page:3}} } }),
    result => ({ ...result, rows: [...result.rows, result.rows[0]] }),
    result => ({ ...result, rows: Array.from({length:201}, (_, i) => ({...result.rows[0], id:`row-${i}`})) }),
    result => ({ ...result, rows: [{...result.rows[0], source:{page:2,locator:'a'.repeat(161)}}] }),
    result => ({ ...result, rows: [{...result.rows[0], quantity:{status:'proposed',value:'1e6',source:{page:2}}}] }),
    result => ({ ...result, portions: Array.from({length:20}, (_, i) => ({
      ...result.portions[0], id:`portion-${i}`, scope:{status:'proposed',value:'a'.repeat(5000),source:{page:2}},
    })) }),
  ];
  for (const corrupt of corruptions) assert.equal(validateCandidates(corrupt(valid), expected), null);
});

test('PDF-02B fences expired attempts and protects results from direct writers and restricted readers', async () => {
  const db = await database();
  try {
    const begun = await asUser(db,ids.editor,() => db.query<{id:string}>(
      'select begin_intake($1,$2,$3,$4) as id',[randomUUID(),'sales.pdf',salesFixture.length,hash]));
    const source = begun.rows[0].id;
    const key = `intake/${source}.pdf`;
    const sql = 'select claim_intake_extraction($1,$2,$3) as value';
    const operation = randomUUID();
    const claim = async (op: string, retry: boolean) => (await asUser(db, ids.editor, () =>
      db.query<{value:{claimed:boolean,attempt:ExtractionAttempt}}>(sql,[source,op,retry]),'pmplus_intake_extractor')).rows[0].value;
    await assert.rejects(claim(operation,false), {code:'PT409'});
    await assert.rejects(asUser(db,ids.editor,() => db.query(sql,[source,operation,false])), {code:'42501'});
    await assert.rejects(asUser(db,ids.editor,() => db.query(sql,[source,operation,false]), 'pmplus_intake_verifier'), {code:'42501'});

    await asUser(db,ids.editor,() => db.query('insert into storage.objects(bucket_id,name,metadata) values ($1,$2,$3)',
      ['job-pdfs',key,JSON.stringify({size:salesFixture.length})]));
    await asUser(db,ids.editor,() => db.query('select verify_intake($1,1,$2,$3,$4,2)',[source,key,salesFixture.length,hash]),'pmplus_intake_verifier');
    const first = await claim(operation,false);
    assert.equal(first.claimed,true);
    const observerOperation = randomUUID();
    const repeated = await claim(observerOperation,true);
    assert.equal(repeated.claimed,false);
    assert.equal(repeated.attempt.id, first.attempt.id);
    await db.query("update intake_attempts set deadline_at=clock_timestamp()-interval '1 second' where id=$1",[first.attempt.id]);
    assert.equal((await claim(operation,true)).attempt.status,'failed');
    assert.equal((await claim(observerOperation,true)).attempt.failure,'timeout');
    assert.equal((await claim(randomUUID(),false)).attempt.id,first.attempt.id);

    const next = await claim(randomUUID(),true);
    assert.equal(next.claimed,true);
    assert.notEqual(next.attempt.id,first.attempt.id);
    async function finish(attempt: ExtractionAttempt) {
      const payload = validResult({sourceId:source,sourceVersion:1,attemptId:attempt.id,pageCount:2});
      return (await asUser(db,ids.editor,() => db.query<{value:ExtractionAttempt}>(
        'select finish_intake_extraction($1,1,$2,$3,null) as value',[source,attempt.id,JSON.stringify(payload)]),'pmplus_intake_extractor')).rows[0].value;
    }
    assert.equal((await finish(first.attempt)).failure,'timeout');
    assert.equal((await finish(next.attempt)).status,'ready');
    assert.equal((await claim(randomUUID(),true)).attempt.id,next.attempt.id);
    assert.deepEqual((await asUser(db,ids.reviewer,() => db.query('select * from intake_attempts'))).rows,[]);
    await assert.rejects(asUser(db,ids.editor,() => db.query('update intake_attempts set status = $1',['ready'])),{code:'42501'});
    assert.equal((await db.query('select * from jobs')).rows.length, 0);
    assert.deepEqual((await db.query<{revision:number}>('select revision from intake_targets')).rows,[{revision:1}]);
  } finally { await db.close(); }
});
