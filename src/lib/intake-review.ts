import { z } from 'zod';
import { jacketSchema, materialSchema, newJacket, portionSchema } from './model';
import type { IntakeSource, IntakeTarget } from './intake';
import type { CandidateSource, ExtractionAttempt } from './intake-candidates';

const reference = z.string().regex(/^[A-Za-z0-9_-]{1,48}$/);
export const jobField = z.enum([
  'title', 'customer_name', 'customer_contact', 'site_address', 'po_reference', 'proposal_reference', 'design_associate', 'scope',
]);
export const draftData = z.strictObject({
  ...jacketSchema.shape,
  title: z.string().trim().max(160),
  portions: z.array(z.strictObject({
    ...portionSchema.shape,
    name: z.string().trim().max(160),
    supply_only: z.boolean().nullable(),
    materials: z.array(z.strictObject({
      ...materialSchema.shape,
      quantity: z.string().trim().max(17).nullable(),
    })).max(50),
  })).min(1).max(20),
}).superRefine((data, ctx) => {
  const ids = data.portions.flatMap(part => [part.id, ...part.materials.map(line => line.id)]).map(id => id.toLowerCase());
  if (ids.length !== new Set(ids).size) ctx.addIssue({code:'custom',message:'Each portion and material needs a distinct ID.'});
});

export const draftSchema = z.strictObject({
  data: draftData,
  jobFields: z.array(jobField).max(8),
  portions: z.array(z.strictObject({ candidate: reference, portion: z.uuid() })).max(20),
  materials: z.array(z.strictObject({ row: reference, material: z.uuid(), confirmedPhysical: z.boolean() })).max(200),
  scopeRows: z.array(reference).max(200),
});

export const warningSchema = z.strictObject({
  target_id: z.uuid().nullable(),
  job_id: z.uuid().nullable(),
  title: z.string().max(160).nullable(),
  rows: z.array(reference).max(200),
  same_pdf: z.boolean(),
  po: z.boolean(),
  pn: z.boolean(),
});

export type DraftJacket = z.infer<typeof draftData>;
export type IntakeDraft = z.infer<typeof draftSchema>;
export type IntakeWarning = z.infer<typeof warningSchema>;
export type IntakePublication = {
  id: string;
  job_id: string;
  reviewed_by: string;
  reviewed_at: string;
  reviewed_revision: number;
  published_by: string;
  published_at: string;
  publisher_name: string;
};
export type IntakeTargetSummary = IntakeTarget & {
  title: string | null;
  attempt_id: string | null;
  creator_name: string;
  editor_name: string;
  reviewer_name: string | null;
  reviewed_revision: number | null;
  reviewed_at: string | null;
  publication: IntakePublication | null;
};
export type IntakeTargetDetail = IntakeTarget & {
  attempt_id: string | null;
  draft: IntakeDraft | null;
  dispositions: IntakeDispositions | null;
  reviewed_revision: number | null;
  review_reason: string | null;
  reviewed_warnings: IntakeWarning[] | null;
  warnings: IntakeWarning[];
};
export type IntakeDetail = {
  source: IntakeSource;
  targets: IntakeTargetSummary[];
  matches: Pick<IntakeSource, 'id' | 'filename' | 'created_at'>[];
  extraction: ExtractionAttempt | null;
};

export function newIntakeDraft(): IntakeDraft {
  const data = newJacket();
  return {
    data: { ...data, portions: [{ ...data.portions[0], supply_only: null, materials: [] }] },
    jobFields: [], portions: [], materials: [], scopeRows: [],
  };
}

export type ReviewDecision = {
  decision: 'manual' | 'unknown' | 'accepted' | 'corrected' | 'excluded' | 'scope';
  evidence?: CandidateSource[];
  manual?: boolean;
};
export type IntakeDispositions = {
  job: Record<string, ReviewDecision>;
  portions: Array<{ id: string; source: CandidateSource; portion?: string; decision?: ReviewDecision['decision']; fields?: Record<string, ReviewDecision> }>;
  rows: Array<{ id: string; source: CandidateSource; material?: string; decision?: ReviewDecision['decision']; fields?: Record<string, ReviewDecision>; confirmedPhysical?: boolean; sku?: ReviewDecision }>;
};
