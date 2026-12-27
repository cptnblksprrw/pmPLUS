import { z } from 'zod';

const unknown = (max: number) => z.string().trim().max(max).nullable().transform(v => v || null);
export const materialSchema = z.object({
  id: z.uuid(), product: unknown(300), supplier: unknown(300), variation: unknown(300),
  quantity: z.string().nullable().transform(v => v?.trim() || null)
    .refine(v => v === null || (/^\d{1,12}(\.\d{1,4})?$/.test(v) && Number(v) > 0), 'Enter a positive quantity with at most 4 decimal places.'),
  unit: unknown(80),
}).refine(v => !v.quantity || !!v.unit, { message: 'A known quantity needs an explicit unit.', path: ['unit'] });
export const portionSchema = z.object({
  id: z.uuid(), name: z.string().trim().min(1).max(160), flooring_type: unknown(160),
  scope: unknown(5000), dependencies: unknown(2000),
  proposed_date: z.union([z.iso.date(), z.literal(''), z.null()]).transform(v => v || null),
  supply_only: z.boolean(), materials: z.array(materialSchema).max(50),
});
export const jacketSchema = z.object({
  title: z.string().trim().min(1, 'Give this job a short name.').max(160),
  customer_name: unknown(300), customer_contact: unknown(500), site_address: unknown(1000),
  po_reference: unknown(160), scope: unknown(5000), portions: z.array(portionSchema).min(1).max(20),
  // Older forms omit these keys. Only an explicit null/blank clears a saved value.
  proposal_reference: unknown(160).optional(), design_associate: unknown(300).optional(),
}).superRefine((v, ctx) => {
  const ids = v.portions.flatMap(p => [p.id, ...p.materials.map(m => m.id)]).map(id => id.toLowerCase());
  if (new Set(ids).size !== ids.length) ctx.addIssue({ code: 'custom', message: 'Portions and materials need distinct IDs.' });
});
export const saveSchema = z.object({ id: z.uuid().nullable(), version: z.number().int().positive().nullable(), data: jacketSchema });
export type Jacket = z.infer<typeof jacketSchema>;
export type Portion = Jacket['portions'][number];
export type Material = Portion['materials'][number];
export type Staff = { id: string; display_name: string; active: boolean; job_read: boolean; job_edit: boolean; attachment_read: boolean; attachment_upload: boolean; note_add: boolean };
export type Note = { id: string; body: string; author_name: string; created_at: string };
export type Attachment = { id: string; job_id: string; filename: string; state: 'pending' | 'ready' | 'failed'; byte_size: number; uploader_name: string; created_at: string; intake_review?: { source_id: string; target_id: string } };
export type Job = Jacket & { id: string; version: number; updated_at: string; notes: Note[]; attachments: Attachment[] };
export const newMaterial = (): Material => ({ id: crypto.randomUUID(), product: null, supplier: null, variation: null, quantity: null, unit: null });
export const newPortion = (): Portion => ({ id: crypto.randomUUID(), name: '', flooring_type: null, scope: null, dependencies: null, proposed_date: null, supply_only: false, materials: [newMaterial()] });
export const newJacket = (): Jacket => ({ title: '', customer_name: null, customer_contact: null, site_address: null, po_reference: null, proposal_reference: null, design_associate: null, scope: null, portions: [newPortion()] });
export function unknownFields(job: Jacket): { intake: string[]; scheduling: string[] } {
  const missing: string[] = [];
  const scheduling: string[] = [];
  for (const [key, label] of [['customer_name','Customer'],['customer_contact','Contact'],['site_address','Site'],['po_reference','PJ / PO reference'],['proposal_reference','PN / proposal reference'],['design_associate','Design associate / salesperson'],['scope','Job scope']] as const)
    if (!job[key]) missing.push(label);
  job.portions.forEach((p, i) => {
    const label = p.name || `Portion ${i + 1}`;
    if (!p.flooring_type) missing.push(`${label}: flooring type`);
    if (!p.scope) missing.push(`${label}: scope`);
    if (!p.dependencies) missing.push(`${label}: dependencies (enter None if checked)`);
    if (!p.proposed_date) scheduling.push(`${label}: proposed date (unconfirmed)`);
    if (!p.materials.length) missing.push(`${label}: materials not entered`);
    p.materials.forEach((m, n) => {
      for (const [key, name] of [['product','product'],['supplier','supplier'],['variation','variation'],['quantity','quantity'],['unit','unit']] as const)
        if (!m[key]) missing.push(`${label}, material ${n + 1}: ${name}`);
    });
  });
  return { intake: missing, scheduling };
}
