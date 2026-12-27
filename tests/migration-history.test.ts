import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { database } from './support/database';

test('fresh preview applies ordered versions once and exposes an untracked baseline', async () => {
  const dir = 'supabase/migrations';
  const files = (await readdir(dir)).filter(f => f.endsWith('.sql')).sort();
  const versions = files.map(f => {
    assert.match(f, /^\d+_.+\.sql$/);
    return f.split('_')[0];
  });
  assert.equal(new Set(versions).size, files.length);
  assert.deepEqual(versions.slice(0, 5), [
    '202610260001', '202610260002', '202610270003', '202610270004', '202612230005',
  ]);

  const db = await database();
  try {
    const applied = await db.query('select name from test_support.migrations order by name');
    assert.deepEqual(applied.rows, files.map(name => ({ name })));
    const inspect = await readFile('scripts/inspect-preview.sql', 'utf8');
    // Like SQL Editor, the local harness has no Supabase CLI history.
    const [report] = (await db.query<Record<string, unknown>>(inspect)).rows;
    assert.equal(report.history_table, null);
    assert.equal(report.staff_relation, 'staff');
    assert.equal(report.staff_auth_fk, true);
    assert.equal(report.pdf_bucket_public, false);
    assert.deepEqual(report.intake_columns, ['design_associate', 'proposal_reference']);
    const baseline = await readFile(dir + '/' + files[0], 'utf8');
    await assert.rejects(db.exec(baseline), { code: '42P07', message: /staff/ });
    assert.deepEqual((await db.query<Record<string, unknown>>(inspect)).rows, [report]);
  } finally {
    await db.close();
  }
});
