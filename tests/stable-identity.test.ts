import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import type { Jacket } from '../src/lib/model';
import { asUser, database, ids, jacket } from './support/database';

const tables = ['jobs', 'portions', 'materials', 'audit_events'];

test('upgraded jackets retain identity and restrictive links across edits, ordering and removals', async () => {
  const path = await mkdtemp(join(tmpdir(), 'pmplus-stable-pg-'));
  let db = await database(path, '202610270004_explicit_job_conflict.sql');
  const save = (id: string | null, version: number | null, data: unknown, actor = ids.editor) =>
    asUser(db, actor, () => db.query<{ id: string }>('select save_job($1,$2,$3) id', [id, version, JSON.stringify(data)]));
  const snapshot = () => Promise.all(tables.map(async table => (await db.query(`select * from ${table} order by id`)).rows));
  try {
    const original: Jacket = jacket();
    const [main, bedroom] = original.portions;
    const [oldPortion, newPortion] = jacket().portions;
    const [oldMaterial, newMaterial] = [oldPortion.materials[0], newPortion.materials[0]].map(material => ({
      ...material, id: crypto.randomUUID(),
    }));
    main.materials.push(oldMaterial);
    original.portions.push(oldPortion);

    const id = (await save(null, null, {
      ...original, proposal_reference: '0007-SYNTH-PN', design_associate: 'Synthetic Riley',
    })).rows[0].id;
    await db.exec(`
      create table test_support.portion_links (portion_id uuid references portions(id) on delete restrict);
      create table test_support.material_links (material_id uuid references materials(id) on delete restrict);
    `);
    await db.query('insert into test_support.portion_links values ($1)', [main.id]);
    await db.query('insert into test_support.material_links values ($1)', [bedroom.materials[0].id]);
    const beforeMigration = await snapshot();
    await db.close();
    db = await database(path);
    assert.deepEqual(await snapshot(), beforeMigration);

    const edited = {
      ...original,
      title: 'Synthetic revised jacket',
      portions: [{ ...bedroom, materials: [{ ...bedroom.materials[0], product: 'Synthetic linked carpet' }] }, {
        ...main, name: 'Updated scope grouping', materials: [newMaterial, { ...main.materials[0], quantity: '123456789012.0123' }],
      }, newPortion],
    };
    await save(id, 1, edited);
    await db.close();
    db = await database(path);
    const portions = await asUser(db, ids.reviewer, () => db.query('select id, position from portions where job_id=$1 order by position', [id]));
    assert.deepEqual(portions.rows, edited.portions.map((portion, position) => ({ id: portion.id, position })));
    const materials = await db.query('select id, portion_id, position, quantity::text from materials where portion_id=$1 order by position', [main.id]);
    assert.deepEqual(materials.rows, [
      { id: newMaterial.id, portion_id: main.id, position: 0, quantity: null },
      { id: main.materials[0].id, portion_id: main.id, position: 1, quantity: '123456789012.0123' },
    ]);
    assert.equal((await db.query('select id from materials where id in ($1,$2)', [oldMaterial.id, oldPortion.materials[0].id])).rows.length, 0);
    assert.equal((await db.query('select id from portions where id=$1', [oldPortion.id])).rows.length, 0);
    assert.deepEqual((await db.query('select portion_id, name from test_support.portion_links join portions on id=portion_id')).rows, [
      { portion_id: main.id, name: 'Updated scope grouping' },
    ]);
    assert.deepEqual((await db.query('select material_id, product from test_support.material_links join materials on id=material_id')).rows, [
      { material_id: bedroom.materials[0].id, product: 'Synthetic linked carpet' },
    ]);

    const audit = await db.query<{ actor_id: string; before_data: typeof original; after_data: typeof edited & { proposal_reference: string; design_associate: string } }>(
      "select actor_id, before_data, after_data from audit_events where job_id=$1 and action='job.updated'", [id],
    );
    assert.equal(audit.rows[0].actor_id, ids.editor);
    assert.deepEqual(audit.rows[0].before_data.portions.map(p => p.id), original.portions.map(p => p.id));
    assert.deepEqual(audit.rows[0].after_data.portions, edited.portions);
    assert.equal(audit.rows[0].after_data.proposal_reference, '0007-SYNTH-PN');
    assert.equal(audit.rows[0].after_data.design_associate, 'Synthetic Riley');

    // Each failed edit also changes the title and adds a row before deletion is attempted.
    const [retainedBedroom, retainedMain] = edited.portions;
    const extraPortion = jacket().portions[0];
    const afterEdit = await snapshot();
    for (const portions of [
      [{ ...retainedBedroom, materials: [] }, retainedMain, newPortion],
      [retainedBedroom, newPortion],
      [retainedMain, newPortion],
    ]) {
      await assert.rejects(save(id, 2, { ...edited, title: 'Unsaved title', portions: [...portions, extraPortion] }), { code: 'PT422' });
      assert.deepEqual(await snapshot(), afterEdit);
    }
    await assert.rejects(save(id, 1, original), { code: 'PT409' });
    await assert.rejects(save(id, 2, edited, ids.reviewer), { code: '42501' });
    assert.deepEqual(await snapshot(), afterEdit);

    await save(id, 2, { ...edited, proposal_reference: null });
    assert.deepEqual((await db.query('select proposal_reference, design_associate, version from jobs where id=$1', [id])).rows, [
      { proposal_reference: null, design_associate: 'Synthetic Riley', version: 3 },
    ]);
  } finally {
    await db.close();
    await rm(path, { recursive: true, force: true });
  }
});

test('direct saves reject duplicate IDs and refuse to claim another job or portion’s rows', async () => {
  const db = await database();
  const save = (id: string | null, version: number | null, data: unknown) =>
    asUser(db, ids.editor, () => db.query<{ id: string }>('select save_job($1,$2,$3) id', [id, version, JSON.stringify(data)]));
  const snapshot = () => Promise.all(tables.map(async table => (await db.query(`select * from ${table} order by id`)).rows));
  try {
    const first = jacket();
    const second = jacket();
    const id = (await save(null, null, first)).rows[0].id;
    await save(null, null, second);
    const [portion, otherPortion] = first.portions;
    const [foreignPortion] = second.portions;
    const [material] = portion.materials;
    const before = await snapshot();
    const rejected = [
      [portion, { ...otherPortion, id: portion.id.toUpperCase() }],
      [{ ...portion, materials: [material, { ...material, id: material.id.toUpperCase() }] }, otherPortion],
      [{ ...portion, materials: [{ ...material, id: portion.id }] }, otherPortion],
      [portion, foreignPortion],
      [{ ...portion, materials: foreignPortion.materials }, otherPortion],
      [{ ...portion, materials: [] }, { ...otherPortion, materials: [material] }],
    ];
    for (const portions of rejected) {
      await assert.rejects(save(id, 1, { ...first, title: 'Unsaved title', portions }), { code: '22023' });
      assert.deepEqual(await snapshot(), before);
    }
    await assert.rejects(save(null, null, first), { code: '22023' });
    assert.deepEqual(await snapshot(), before);
  } finally {
    await db.close();
  }
});
