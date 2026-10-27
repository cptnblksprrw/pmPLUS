import { test } from 'node:test';
import assert from 'node:assert/strict';
import { jacketSchema, unknownFields } from '../src/lib/model';
import { safeFilename, validatePdf } from '../src/lib/server/files';
import { jacket } from './support/database';
test('unknown data stays unknown; units, date validity and duplicate IDs are checked', () => {
  const input = jacket(); const valid = jacketSchema.parse(input);
  assert.equal(valid.customer_contact,null); assert.equal(valid.portions[1].materials[0].quantity,null);
  assert.ok(unknownFields(valid).includes('Site'));
  assert.ok(unknownFields(valid).some(x => x.includes('quantity')));
  assert.equal(jacketSchema.safeParse({...input,portions:[{...input.portions[0],proposed_date:'2026-02-30'}]}).success,false);
  const invalid = structuredClone(input); invalid.portions[0].materials[0].unit = '';
  assert.equal(jacketSchema.safeParse(invalid).success,false);
  assert.equal(jacketSchema.safeParse({...input,portions:[input.portions[0],input.portions[0]]}).success,false);
});
test('PDF checks reject spoofed/oversized/truncated files; header filenames cannot inject', () => {
  assert.throws(() => validatePdf(Buffer.from('<html>not a pdf</html>'),'test.pdf','application/pdf'));
  assert.throws(() => validatePdf(Buffer.from('%PDF-1.4 missing end'),'test.pdf','application/pdf'));
  assert.throws(() => validatePdf(new Uint8Array(20971521),'test.pdf','application/pdf'));
  assert.match(validatePdf(Buffer.from('%PDF-1.4\n%%EOF\n'),'synthetic.pdf','application/pdf'),/^[a-f0-9]{64}$/);
  assert.ok(!/[\r\n"\\/]/.test(safeFilename('../../evil\r\n".pdf')));
});
