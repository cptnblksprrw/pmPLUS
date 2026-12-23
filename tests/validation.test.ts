import { test } from 'node:test';
import assert from 'node:assert/strict';
import { jacketSchema, unknownFields } from '../src/lib/model';
import { safeFilename, validatePdf } from '../src/lib/server/files';
import { dbError } from '../src/lib/server/http';
import { jacket } from './support/database';
test('unknown data stays unknown; units, date validity and duplicate IDs are checked', () => {
  const input = jacket(); const valid = jacketSchema.parse(input);
  assert.equal(valid.customer_contact,null); assert.equal(valid.portions[1].materials[0].quantity,null);
  assert.ok(unknownFields(valid).intake.includes('Site'));
  assert.ok(unknownFields(valid).intake.some(x => x.includes('quantity')));
  assert.equal(jacketSchema.safeParse({...input,portions:[{...input.portions[0],proposed_date:'2026-02-30'}]}).success,false);
  const invalid = structuredClone(input); invalid.portions[0].materials[0].unit = '';
  assert.equal(jacketSchema.safeParse(invalid).success,false);
  assert.equal(jacketSchema.safeParse({...input,portions:[input.portions[0],input.portions[0]]}).success,false);
  const [first, second] = input.portions;
  assert.equal(jacketSchema.safeParse({ ...input, portions: [first, { ...second, id: first.id.toUpperCase() }] }).success, false);
});

test('linked jacket row removal has a distinct response from a stale edit', () => {
  assert.throws(() => dbError({ code: 'PT422' }), { status: 422, message: /linked portion or material/ });
  assert.throws(() => dbError({ code: 'PT409' }), { status: 409, message: /Another person saved this job/ });
});

test('optional intake fields preserve omission versus clearing, and dates stay separate from intake follow-up', () => {
  const input = jacket();
  const legacy = jacketSchema.parse(input);
  assert.equal(Object.hasOwn(legacy, 'proposal_reference'), false);
  assert.equal(Object.hasOwn(legacy, 'design_associate'), false);
  const populated = jacketSchema.parse({...input, proposal_reference: ' 0007-SYNTH-PN ', design_associate: ' Synthetic Riley '});
  assert.equal(populated.proposal_reference, '0007-SYNTH-PN');
  assert.equal(populated.design_associate, 'Synthetic Riley');
  const cleared = jacketSchema.parse({...input, proposal_reference: null, design_associate: '  '});
  assert.equal(cleared.proposal_reference, null); assert.equal(cleared.design_associate, null);
  const missing = unknownFields(cleared);
  assert.ok(missing.intake.includes('PN / proposal reference'));
  assert.ok(missing.intake.includes('Design associate / salesperson'));
  assert.ok(missing.scheduling.every(label => label.includes('proposed date')));
  assert.equal(missing.scheduling.length, 2);
  assert.ok(!missing.intake.some(label => label.includes('proposed date')));
  for (const invalid of [{proposal_reference: 3}, {design_associate: {}}, {proposal_reference: 'x'.repeat(161)}, {design_associate: 'x'.repeat(301)}])
    assert.equal(jacketSchema.safeParse({...input, ...invalid}).success, false);
});
test('PDF checks reject spoofed/oversized/truncated files; header filenames cannot inject', () => {
  assert.throws(() => validatePdf(Buffer.from('<html>not a pdf</html>'),'test.pdf','application/pdf'));
  assert.throws(() => validatePdf(Buffer.from('%PDF-1.4 missing end'),'test.pdf','application/pdf'));
  assert.throws(() => validatePdf(new Uint8Array(20971521),'test.pdf','application/pdf'));
  assert.match(validatePdf(Buffer.from('%PDF-1.4\n%%EOF\n'),'synthetic.pdf','application/pdf'),/^[a-f0-9]{64}$/);
  assert.ok(!/[\r\n"\\/]/.test(safeFilename('../../evil\r\n".pdf')));
});
