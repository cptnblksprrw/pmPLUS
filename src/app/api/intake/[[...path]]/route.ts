import { z } from 'zod';
import { boundedJson, checkOrigin, dbError, failure, HttpError, json } from '@/lib/server/http';
import { readUpload } from '@/lib/server/files';
import { latestExtraction, runExtraction } from '@/lib/server/intake-extraction';
import { intakeSession, intakeSource, verifyStoredSource } from '@/lib/server/intake';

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
      const targets = await db.from('intake_targets').select('*').eq('source_id', source.id).order('created_at');
      dbError(targets.error);
      const matches = await db.from('intake_sources').select('id,filename,created_at').eq('sha256', source.sha256)
        .neq('id', source.id).not('verified_at', 'is', null).order('created_at', { ascending: false }).limit(20);
      dbError(matches.error);
      const extraction = await latestExtraction(db, source.id);
      return json({ source, targets: targets.data, matches: matches.data, extraction });
    }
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
