import { z } from 'zod';
import { boundedJson, checkOrigin, dbError, failure, HttpError, json } from '@/lib/server/http';
import { readUpload, pdfResponse } from '@/lib/server/files';
import { latestExtraction, runExtraction } from '@/lib/server/intake-extraction';
import { draftSchema, warningSchema } from '@/lib/intake-review';
import { reviewIntakeDraft, saveIntakeDraft, targetDetail } from '@/lib/server/intake-review';
import { intakeSession, intakeSource, verifiedPdfBytes, verifyStoredSource } from '@/lib/server/intake';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
type Context = { params: Promise<{ path?: string[] }> };

function sourceId(id: string) {
  if (!z.uuid().safeParse(id).success) throw new HttpError(404, 'Intake source not found.');
  return id;
}

export async function GET(_request: Request, context: Context) {
  try {
    const { path = [] } = await context.params;
    const { db } = await intakeSession();
    if (!path.length) {
      const result = await db.from('intake_sources').select('*').order('created_at', { ascending: false }).limit(100);
      dbError(result.error);
      return json(result.data);
    }
    if (path.length === 1) {
      const source = await intakeSource(db, sourceId(path[0]));
      const targets = await db.rpc('intake_targets_for_source', { p_source: source.id });
      dbError(targets.error);
      const matches = await db.from('intake_sources').select('id,filename,created_at').eq('sha256', source.sha256)
        .neq('id', source.id).not('verified_at', 'is', null).order('created_at', { ascending: false }).limit(20);
      dbError(matches.error);
      const extraction = await latestExtraction(db, source.id);
      return json({ source, targets: targets.data, matches: matches.data, extraction });
    }
    if (path.length === 2 && path[1] === 'pdf') {
      const source = await intakeSource(db, sourceId(path[0]));
      if (!source.verified_at) throw new HttpError(404, 'Original PDF is awaiting verification.');
      return pdfResponse(await verifiedPdfBytes(db, source), source.filename);
    }
    if (path.length === 3 && path[1] === 'targets')
      return json(await targetDetail(db, sourceId(path[0]), sourceId(path[2])));
    throw new HttpError(404, 'Page not found.');
  } catch (error) { return failure(error); }
}

export async function POST(request: Request, context: Context) {
  try {
    checkOrigin(request);
    const { path = [] } = await context.params;
    const { db } = await intakeSession();
    if (!path.length) {
      const operation = z.uuid().safeParse(request.headers.get('x-upload-operation'));
      if (!operation.success) throw new HttpError(400, 'An upload operation ID is required.');
      const { bytes, filename, hash } = await readUpload(request);
      const begun = await db.rpc('begin_intake', {
        p_operation: operation.data, p_filename: filename, p_size: bytes.length, p_sha256: hash,
      });
      if (begun.error?.code === 'PT409') throw new HttpError(409, 'This upload operation belongs to a different PDF.');
      dbError(begun.error);
      const source = await intakeSource(db, begun.data);
      if (source.verified_at) return json(source);
      // A previous upload can have reached Storage even if its response was lost.
      await db.storage.from('job-pdfs').upload(source.object_key, bytes, { contentType: 'application/pdf', upsert: false });
      return json(await verifyStoredSource(db, source.id), 201);
    }
    if (path.length === 2 && path[1] === 'targets') {
      const parsed = z.strictObject({ operation: z.uuid(), confirmed: z.literal(true) }).safeParse(await boundedJson(request));
      if (!parsed.success) throw new HttpError(400, 'Confirm that you want a separate jacket from this PDF.');
      const result = await db.rpc('add_intake_target', {
        p_source: sourceId(path[0]), p_operation: parsed.data.operation, p_confirmed: parsed.data.confirmed,
      });
      dbError(result.error);
      return json({ id: result.data }, 201);
    }
    if (path.length === 4 && path[1] === 'targets') {
      const source = sourceId(path[0]);
      const target = sourceId(path[2]);
      const revision = z.number().int().positive().max(2147483647);
      const body = await boundedJson(request);
      if (path[3] === 'save') {
        const parsed = z.strictObject({ revision, attempt: z.uuid().nullable(), draft: draftSchema }).safeParse(body);
        if (!parsed.success) throw new HttpError(400, 'Check the draft fields, quantities and candidate choices.');
        const { data } = parsed;
        await saveIntakeDraft(db, await targetDetail(db, source, target), data.revision, data.attempt, data.draft);
        return json(await targetDetail(db, source, target));
      }
      if (path[3] === 'review') {
        const parsed = z.strictObject({ revision, warnings: z.array(warningSchema), reason: z.string().trim().max(500), wholePdf: z.boolean() }).safeParse(body);
        if (!parsed.success) throw new HttpError(400, 'Review the current draft and its warnings.');
        const { data } = parsed;
        await reviewIntakeDraft(db, await targetDetail(db, source, target), data.revision, data.warnings, data.reason, data.wholePdf);
        return json(await targetDetail(db, source, target));
      }
      if (path[3] === 'publish') {
        const parsed = z.strictObject({ revision }).safeParse(body);
        if (!parsed.success) throw new HttpError(400, 'Select a reviewed draft to publish.');
        await targetDetail(db, source, target);
        const result = await db.rpc('publish_intake_target', { p_target: target, p_revision: parsed.data.revision });
        if (result.error?.code === 'PT409')
          throw new HttpError(409, 'The current jacket or duplicate warnings need review before publishing. Reload the saved draft.');
        dbError(result.error);
        return json({ id: result.data });
      }
    }
    if (path.length === 2 && path[1] === 'extract') {
      const parsed = z.strictObject({ operation: z.uuid(), retry: z.boolean() }).safeParse(await boundedJson(request));
      if (!parsed.success) throw new HttpError(400, 'Invalid extraction request.');
      const source = await intakeSource(db, sourceId(path[0]));
      return json(await runExtraction(db, source, parsed.data.operation, parsed.data.retry));
    }
    if (path.length === 2 && path[1] === 'verify') {
      const source = await intakeSource(db, sourceId(path[0]));
      return json(await verifyStoredSource(db, source.id));
    }
    if (path.length === 2 && path[1] === 'resume') {
      const source = await intakeSource(db, sourceId(path[0]));
      const { bytes, filename, hash } = await readUpload(request);
      if (source.byte_size !== bytes.length || source.sha256 !== hash || source.filename !== filename)
        throw new HttpError(409, 'Select the same PDF to resume this upload.');
      if (!source.verified_at)
        await db.storage.from('job-pdfs').upload(source.object_key, bytes, { contentType: 'application/pdf', upsert: false });
      return json(await verifyStoredSource(db, source.id));
    }
    throw new HttpError(404, 'Page not found.');
  } catch (error) { return failure(error); }
}
