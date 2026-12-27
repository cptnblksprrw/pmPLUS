import { z } from 'zod';

export const CONTRACT_VERSION = 1;
export const MAX_CANDIDATE_BYTES = 64 * 1024;

const text = (max: number) => z.string().trim().min(1).max(max);
const evidence = z.strictObject({ page: z.number().int().min(1).max(20), locator: text(160).optional() });

function candidate<T extends z.ZodType>(value: T) {
  const proposed = z.strictObject({ value, source: evidence });
  return z.discriminatedUnion('status', [
    proposed.extend({ status: z.literal('proposed') }),
    z.strictObject({ status: z.literal('unknown') }),
    z.strictObject({ status: z.literal('ambiguous'), reason: text(300), alternatives: z.array(proposed).max(4) }),
  ]);
}

const stableId = z.string().regex(/^[A-Za-z0-9_-]{1,48}$/);
const portion = z.strictObject({
  id: stableId,
  source: evidence,
  name: candidate(text(160)),
  rooms: candidate(text(500)),
  flooring_type: candidate(text(160)),
  scope: candidate(text(5000)),
  proposed_date: candidate(z.iso.date()),
  supply_only: candidate(z.boolean()),
});
const row = z.strictObject({
  id: stableId,
  source: evidence,
  classification: z.enum(['material', 'work_charge', 'unresolved']),
  description: text(300),
  product: candidate(text(300)),
  supplier: candidate(text(300)),
  variation: candidate(text(300)),
  sku: candidate(text(300)),
  quantity: candidate(z.string().regex(/^\d{1,12}(\.\d{1,4})?$/).refine(value => Number(value) > 0)),
  unit: candidate(text(80)),
});
const contract = z.strictObject({
  contractVersion: z.literal(CONTRACT_VERSION),
  sourceId: z.uuid(),
  sourceVersion: z.literal(1),
  attemptId: z.uuid(),
  pageCount: z.number().int().min(1).max(20),
  job: z.strictObject({
    title: candidate(text(160)),
    customer_name: candidate(text(300)),
    customer_contact: candidate(text(500)),
    site_address: candidate(text(1000)),
    po_reference: candidate(text(160)),
    proposal_reference: candidate(text(160)),
    design_associate: candidate(text(300)),
    scope: candidate(text(5000)),
  }),
  portions: z.array(portion).max(20),
  rows: z.array(row).max(200),
});

export type Candidates = z.infer<typeof contract>;
export type CandidateSource = z.infer<typeof evidence>;
export type CandidateValue = Candidates['job']['title'] | Candidates['portions'][number]['supply_only'];
export type CandidateJobField = keyof Candidates['job'];
export type ExtractionFailure = 'timeout' | 'unavailable' | 'missing_text' | 'invalid_result' | 'source_unavailable';
export type ExtractionAttempt = {
  id: string;
  source_id: string;
  source_version: 1;
  contract_version: 1;
  status: 'running' | 'ready' | 'failed';
  failure: ExtractionFailure | null;
  result: Candidates | null;
  started_by: string;
  started_at: string;
  deadline_at: string;
  finished_at: string | null;
};

export function validateCandidates(raw: unknown, expected: Pick<Candidates, 'sourceId' | 'sourceVersion' | 'attemptId' | 'pageCount'>): Candidates | null {
  try {
    if (Buffer.byteLength(JSON.stringify(raw) ?? '') > MAX_CANDIDATE_BYTES) return null;
  } catch { return null; }
  const parsed = contract.safeParse(raw);
  if (!parsed.success) return null;
  const result = parsed.data;
  if (result.sourceId !== expected.sourceId || result.sourceVersion !== expected.sourceVersion
      || result.attemptId !== expected.attemptId || result.pageCount !== expected.pageCount) return null;
  const entries = [...result.portions, ...result.rows];
  if (new Set(entries.map(entry => entry.id)).size !== entries.length) return null;
  const validPage = (source: CandidateSource) => source.page <= result.pageCount;
  const validField = (field: CandidateValue) => {
    if (field.status === 'proposed') return validPage(field.source);
    return field.status === 'unknown' || field.alternatives.every(item => validPage(item.source));
  };
  if (!Object.values(result.job).every(validField)) return null;
  for (const { id: _id, source, ...fields } of result.portions) {
    if (!validPage(source) || !Object.values(fields).every(validField)) return null;
  }
  for (const { id: _id, source, classification: _classification, description: _description, ...fields } of result.rows) {
    if (!validPage(source) || !Object.values(fields).every(validField)) return null;
  }
  return result;
}
