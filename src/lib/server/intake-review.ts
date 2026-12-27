import { jacketSchema } from '../model';
import type { IntakeDispositions, IntakeDraft, IntakeTargetDetail, IntakeWarning, ReviewDecision } from '../intake-review';
import type { Candidates, CandidateValue } from '../intake-candidates';
import { dbError, HttpError } from './http';
import { syntheticCall, type IntakeDatabase } from './intake';

export async function targetDetail(db: IntakeDatabase, source: string, id: string): Promise<IntakeTargetDetail> {
  const target = await db.from('intake_targets').select('*').eq('id', id).eq('source_id', source).maybeSingle();
  dbError(target.error);
  if (!target.data) throw new HttpError(404, 'Jacket draft not found.');
  const warnings = await db.rpc('intake_warnings', { p_target: id });
  dbError(warnings.error);
  return { ...target.data, warnings: warnings.data };
}

function disposition(candidate: CandidateValue, chosen: boolean, value: string | boolean | null | undefined): ReviewDecision {
  const hasValue = value !== undefined && value !== null && value !== '';
  if (candidate.status === 'unknown') return { decision: hasValue ? 'manual' : 'unknown' };
  const evidence = candidate.status === 'proposed' ? [candidate.source] : candidate.alternatives.map(item => item.source);
  if (!chosen || !hasValue) return { decision: 'excluded', evidence, ...(hasValue ? { manual: true } : {}) };
  return { decision: candidate.status === 'proposed' && candidate.value === value ? 'accepted' : 'corrected', evidence };
}

function choices<K, V>(entries: [K, V][]) {
  const values = new Map(entries);
  if (values.size !== entries.length) throw new HttpError(400, 'Each candidate can be assigned only once in this jacket.');
  return values;
}

export function recordDispositions(draft: IntakeDraft, candidates: Candidates | null): { rows: string[]; dispositions: IntakeDispositions } {
  const parts = new Map(draft.data.portions.map(part => [part.id, part]));
  const lines = new Map(draft.data.portions.flatMap(part => part.materials).map(line => [line.id, line]));
  const jobFields = choices(draft.jobFields.map(key => [key, true]));
  const portions = choices(draft.portions.map(choice => [choice.candidate, choice.portion]));
  choices(draft.portions.map(choice => [choice.portion, true]));
  const selected = choices(draft.materials.map(choice => [choice.row, choice]));
  choices(draft.materials.map(choice => [choice.material, true]));
  const scopeRows = choices(draft.scopeRows.map(id => [id, true]));

  if ((jobFields.size || portions.size || selected.size || scopeRows.size) && !candidates)
    throw new HttpError(400, 'A verified extraction is required for candidate selections.');
  for (const [key] of jobFields) {
    if (!candidates || candidates.job[key].status === 'unknown')
      throw new HttpError(400, 'An unknown field can be entered manually.');
  }
  const knownPortions = new Set(candidates?.portions.map(part => part.id));
  for (const [key, id] of portions) {
    if (!knownPortions.has(key) || !parts.has(id)) throw new HttpError(400, 'Check the portions linked to source candidates.');
  }
  const knownRows = new Map(candidates?.rows.map(row => [row.id, row]));
  for (const [key, choice] of selected) {
    const row = knownRows.get(key);
    if (!row || !lines.has(choice.material) || scopeRows.has(key) || row.classification === 'work_charge'
        || (row.classification === 'unresolved' && !choice.confirmedPhysical))
      throw new HttpError(400, 'Only reviewed physical materials can link to a material requirement.');
  }
  for (const [key] of scopeRows) {
    const row = knownRows.get(key);
    if (!row || !draft.data.scope?.includes(row.description)) throw new HttpError(400, 'Check the rows retained in job scope.');
  }

  return {
    rows: [...selected.keys()].sort(),
    dispositions: {
      job: candidates ? Object.fromEntries(Object.entries(candidates.job).map(([key, value]) => {
        const field = key as keyof Candidates['job'];
        return [field, disposition(value, jobFields.has(field), draft.data[field])];
      })) : {},
      portions: candidates?.portions.map(candidate => {
        const id = portions.get(candidate.id);
        const part = id ? parts.get(id) : undefined;
        if (!part) return { id: candidate.id, source: candidate.source, decision: 'excluded' };
        return {
          id: candidate.id, source: candidate.source, portion: part.id,
          fields: {
            name: disposition(candidate.name, true, part.name),
            rooms: disposition(candidate.rooms, true, candidate.rooms.status === 'proposed' && part.scope?.includes(candidate.rooms.value)
              ? candidate.rooms.value : part.scope),
            flooring_type: disposition(candidate.flooring_type, true, part.flooring_type),
            scope: disposition(candidate.scope, true, part.scope),
            proposed_date: disposition(candidate.proposed_date, true, part.proposed_date),
            supply_only: disposition(candidate.supply_only, true, part.supply_only),
          },
        };
      }) || [],
      rows: candidates?.rows.map(candidate => {
        const choice = selected.get(candidate.id);
        const line = choice ? lines.get(choice.material) : undefined;
        if (!line) return { id: candidate.id, source: candidate.source, decision: scopeRows.has(candidate.id) ? 'scope' : 'excluded' };
        const keys = ['product', 'supplier', 'variation', 'quantity', 'unit'] as const;
        return {
          id: candidate.id, source: candidate.source, material: line.id, confirmedPhysical: choice!.confirmedPhysical,
          fields: Object.fromEntries(keys.map(key => [key, disposition(candidate[key], true, line[key])])),
          sku: disposition(candidate.sku, false, null),
        };
      }) || [],
    },
  };
}

function checkWrite(response: Response | null) {
  if (response?.ok) return;
  if (response?.status === 409) throw new HttpError(409, 'The draft or its warnings changed. Reload the saved revision and review again. Your unsaved edits are still here.');
  if (response?.status === 403) throw new HttpError(403, 'Your account does not have access to PDF intake.');
  if (response?.status === 400) throw new HttpError(400, 'The draft could not be saved. Check its fields, candidate choices and warning confirmations.');
  throw new HttpError(503, 'Review is temporarily unavailable. Your changes are still here.');
}

export async function saveIntakeDraft(db: IntakeDatabase, target: IntakeTargetDetail, revision: number, attemptId: string | null, draft: IntakeDraft) {
  let candidates: Candidates | null = null;
  if (attemptId) {
    const attempt = await db.from('intake_attempts').select('result,status').eq('id', attemptId).eq('source_id', target.source_id).maybeSingle();
    dbError(attempt.error);
    if (attempt.data?.status !== 'ready' || !attempt.data.result) throw new HttpError(400, 'Candidate attempt is unavailable.');
    candidates = attempt.data.result;
  }
  const { dispositions, rows } = recordDispositions(draft, candidates);
  const response = await syntheticCall(db, 'save-draft', { target: target.id, revision, attempt: attemptId, draft, dispositions, rows });
  checkWrite(response);
}

export async function reviewIntakeDraft(db: IntakeDatabase, target: IntakeTargetDetail, revision: number, warnings: IntakeWarning[], reason: string, wholePdf: boolean) {
  if (target.revision !== revision) throw new HttpError(409, 'Another person saved this draft. Reload the saved revision and review again.');
  const result = jacketSchema.safeParse(target.draft?.data);
  if (!result.success) {
    if (target.draft?.data.portions.some(part => part.supply_only === null))
      throw new HttpError(400, 'Choose Installation or Supply only for each portion before review.');
    throw new HttpError(400, result.error.issues.map(issue => `${issue.path.join('.')}: ${issue.message}`).join(' '));
  }
  if (!wholePdf) throw new HttpError(400, 'Confirm that each linked jacket provides access to the entire PDF.');
  if (warnings.some(warning => warning.rows.length) && !reason.trim())
    throw new HttpError(400, 'Explain how the overlapping material quantities should be used.');
  const response = await syntheticCall(db, 'review-draft', { target: target.id, revision, warnings, reason, wholePdf });
  checkWrite(response);
}
