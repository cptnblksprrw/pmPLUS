import type { IntakeSource } from '../intake';
import { validateCandidates, type Candidates, type ExtractionAttempt, type ExtractionFailure } from '../intake-candidates';
import { dbError, HttpError } from './http';
import { syntheticCall, verifiedPdfBytes, type IntakeDatabase } from './intake';
import { simulateExtraction } from './synthetic-extraction';

export async function latestExtraction(db: IntakeDatabase, source: string): Promise<ExtractionAttempt | null> {
  const { data, error } = await db.from('intake_attempts').select('*').eq('source_id', source)
    .order('started_at', { ascending: false }).limit(1).maybeSingle();
  dbError(error);
  return data;
}

export async function runExtraction(db: IntakeDatabase, source: IntakeSource, operation: string, retry: boolean) {
  if (!source.verified_at || !source.pages) throw new HttpError(409, 'Verify the stored PDF before extracting.');
  const claim = await syntheticCall(db, 'claim', { source: source.id, operation, retry });
  if (claim?.status === 403) throw new HttpError(403, 'Your account does not have access to PDF intake.');
  if (!claim?.ok) throw new HttpError(503, 'Extraction is temporarily unavailable. You can continue manually.');
  const { claimed, attempt, prior_count } = await claim.json() as {
    claimed: boolean; attempt: ExtractionAttempt; prior_count: number;
  };
  if (!claimed) return attempt;

  const deadline = Date.parse(attempt.deadline_at);
  const binding = { sourceId: source.id, sourceVersion: 1 as const, attemptId: attempt.id, pageCount: source.pages };
  let result: Candidates | null = null;
  let failure: ExtractionFailure | null = null;
  try {
    await verifiedPdfBytes(db, source, AbortSignal.timeout(Math.max(1, deadline - Date.now())));
    if (Date.now() >= deadline) failure = 'timeout';
    else {
      const response = simulateExtraction(source.sha256, binding, prior_count);
      if ('failure' in response) failure = response.failure;
      else {
        result = validateCandidates(response.result, binding);
        if (!result) failure = 'invalid_result';
      }
    }
  } catch {
    failure = Date.now() >= deadline ? 'timeout' : 'source_unavailable';
  }
  const completed = await syntheticCall(db, 'finish', {
    source: source.id, version: source.version, attempt: attempt.id, result, failure,
  });
  if (!completed?.ok) throw new HttpError(503, 'Extraction could not be confirmed. Check its status or continue manually.');
  return await completed.json() as ExtractionAttempt;
}
