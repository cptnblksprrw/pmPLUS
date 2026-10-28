import { z } from 'zod';
import { createHash } from 'node:crypto';
import { supabase, configured } from '@/lib/server/supabase';
import { boundedJson, checkOrigin, dbError, failure, HttpError, json, session } from '@/lib/server/http';
import { MAX_PDF, safeFilename, validatePdf } from '@/lib/server/files';
import { saveSchema, type Attachment } from '@/lib/model';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
type Context = { params: Promise<{ path: string[] }> };
const uuid = (id: string) => { if (!z.uuid().safeParse(id).success) throw new HttpError(404, 'Record not found.'); return id; };

export async function GET(request: Request, context: Context) {
  try {
    const { path } = await context.params;
    if (path.join('/') === 'health') return json({ configured: configured() });
    const { db, staff } = await session();
    if (path.join('/') === 'session') return json(staff);
    if (path.join('/') === 'jobs') {
      const { data, error } = await db.from('jobs').select('id,title,customer_name,po_reference,proposal_reference,updated_at,version').order('updated_at', { ascending: false }).limit(100);
      dbError(error); return json(data);
    }
    if (path.length === 2 && path[0] === 'jobs') {
      const id = uuid(path[1]);
      const { data, error } = await db.from('jobs').select('*,portions(*,materials(id,portion_id,position,product,supplier,variation,quantity::text,unit)),notes(*)').eq('id', id).single();
      if (!data && (!error || error.code === 'PGRST116')) throw new HttpError(404, 'Job not found.');
      dbError(error);
      let attachments: Attachment[] = [];
      if (staff.attachment_read) {
        const result = await db.from('attachments').select('id,job_id,filename,state,byte_size,uploader_name,created_at').eq('job_id', id).order('created_at');
        dbError(result.error); attachments = result.data || [];
      }
      // Cast numeric to text in the query so large decimal quantities never round in JS.
      data.portions.sort((a: {position: number}, b: {position: number}) => a.position - b.position);
      for (const part of data.portions) {
        part.materials.sort((a: {position: number}, b: {position: number}) => a.position - b.position);
        part.materials = part.materials.map((m: {quantity: number | null}) => ({ ...m, quantity: m.quantity === null ? null : String(m.quantity) }));
      }
      data.notes.sort((a: {created_at: string}, b: {created_at: string}) => a.created_at.localeCompare(b.created_at));
      return json({ ...data, attachments });
    }
    if (path.length === 2 && path[0] === 'attachments') {
      if (!staff.attachment_read) throw new HttpError(403, 'Your account cannot download attachments.');
      const { data: file, error } = await db.from('attachments').select('*').eq('id', uuid(path[1])).eq('state', 'ready').single();
      if (!file) throw new HttpError(404, 'Attachment is not available.');
      dbError(error);
      const { data, error: downloadError } = await db.storage.from('job-pdfs').download(file.object_key);
      if (downloadError || !data) throw new HttpError(503, 'The PDF is temporarily unavailable. Please retry.');
      const bytes = Buffer.from(await data.arrayBuffer());
      if (bytes.length !== file.byte_size || createHash('sha256').update(bytes).digest('hex') !== file.sha256)
        throw new HttpError(503, 'The stored PDF could not be verified. Contact the project owner.');
      return new Response(bytes, { headers: {
        'Content-Type': 'application/pdf', 'Content-Disposition': `attachment; filename="${safeFilename(file.filename)}"`,
        'Content-Length': String(bytes.length), 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff',
      } });
    }
    throw new HttpError(404, 'Page not found.');
  } catch (error) { return failure(error); }
}

export async function POST(request: Request, context: Context) {
  try {
    checkOrigin(request);
    const { path } = await context.params;
    const action = path.join('/');
    if (action === 'login') {
      const parsed = z.object({ email: z.email().max(254), password: z.string().min(1).max(200) }).safeParse(await boundedJson(request));
      if (!parsed.success) throw new HttpError(400, 'Enter your email and password.');
      const db = await supabase();
      const { error } = await db.auth.signInWithPassword(parsed.data);
      if (error) throw new HttpError(401, 'Sign-in failed. Check your email and password.');
      try { await session(); } catch {
        await db.auth.signOut(); throw new HttpError(403, 'Your staff account is not enabled for this application.');
      }
      return json({ ok: true });
    }
    if (action === 'logout') {
      const db = await supabase(); await db.auth.signOut(); return json({ ok: true });
    }
    if (action === 'jobs') {
      const { db } = await session('job_edit');
      const parsed = saveSchema.safeParse(await boundedJson(request));
      if (!parsed.success) throw new HttpError(400, parsed.error.issues.map(i => `${i.path.join('.')}: ${i.message}`).join(' '));
      const { id, version, data } = parsed.data;
      const result = await db.rpc('save_job', { p_id: id, p_version: version, p_data: data });
      dbError(result.error); return json({ id: result.data });
    }
    if (path.length === 3 && path[0] === 'jobs' && path[2] === 'notes') {
      const { db } = await session('note_add');
      const body = z.object({ body: z.string().trim().min(1).max(5000) }).safeParse(await boundedJson(request));
      if (!body.success) throw new HttpError(400, 'Enter a note up to 5,000 characters.');
      const result = await db.rpc('add_note', { p_job_id: uuid(path[1]), p_body: body.data.body });
      dbError(result.error); return json({ id: result.data }, 201);
    }
    if (path.length === 3 && path[0] === 'jobs' && path[2] === 'attachments') {
      const { db, staff } = await session('attachment_upload');
      if (!staff.attachment_read) throw new HttpError(403, 'Attachment access is required.');
      const id = uuid(path[1]);
      const { data: job } = await db.from('jobs').select('id').eq('id', id).single();
      if (!job) throw new HttpError(404, 'Job not found.');
      const reader = request.body?.getReader();
      if (!reader) throw new HttpError(400, 'Choose a PDF.');
      const chunks: Uint8Array[] = []; let size = 0;
      while (true) {
        const { value, done } = await reader.read(); if (done) break;
        size += value.length;
        if (size > MAX_PDF) { await reader.cancel(); throw new HttpError(413, 'Choose a PDF up to 20 MiB.'); }
        chunks.push(value);
      }
      const bytes = Buffer.concat(chunks);
      let filename: string;
      try { filename = decodeURIComponent(request.headers.get('x-filename') || 'source.pdf'); }
      catch { throw new HttpError(400, 'Invalid filename.'); }
      const hash = validatePdf(bytes, filename, request.headers.get('content-type') || '');
      filename = safeFilename(filename);
      const begun = await db.rpc('begin_attachment', { p_job_id: id, p_filename: filename, p_size: bytes.length, p_sha256: hash });
      dbError(begun.error);
      const attachmentId = begun.data as string;
      const key = `${id}/${attachmentId}.pdf`;
      try {
        const uploaded = await db.storage.from('job-pdfs').upload(key, bytes, { contentType: 'application/pdf', upsert: false });
        if (uploaded.error) throw new Error('Object upload failed');
        const verified = await db.storage.from('job-pdfs').download(key);
        if (!verified.data || verified.error || createHash('sha256').update(Buffer.from(await verified.data.arrayBuffer())).digest('hex') !== hash)
          throw new Error('Object verification failed');
        const finished = await db.rpc('finish_attachment', { p_id: attachmentId, p_ready: true });
        dbError(finished.error);
      } catch {
        // Preserve pending metadata. A network timeout may have stored the bytes.
        throw new HttpError(503, 'The job is saved, but PDF upload was interrupted. Refresh attachments and use Check upload, or try a new upload.');
      }
      return json({ id: attachmentId }, 201);
    }
    if (path.length === 3 && path[0] === 'attachments' && path[2] === 'reconcile') {
      const { db, staff } = await session('attachment_upload');
      const { data: file } = await db.from('attachments').select('*').eq('id', uuid(path[1])).eq('uploaded_by', staff.id).eq('state', 'pending').single();
      if (!file) throw new HttpError(404, 'No pending upload for your account.');
      const downloaded = await db.storage.from('job-pdfs').download(file.object_key);
      let valid = false;
      if (downloaded.error && !['404','400'].includes(String(downloaded.error.statusCode)))
        throw new HttpError(503, 'Storage is unavailable. Keep this upload pending and retry later.');
      if (downloaded.data) {
        const bytes = Buffer.from(await downloaded.data.arrayBuffer());
        valid = bytes.length === file.byte_size && createHash('sha256').update(bytes).digest('hex') === file.sha256;
      }
      const result = await db.rpc('finish_attachment', { p_id: file.id, p_ready: valid });
      dbError(result.error); return json({ state: valid ? 'ready' : 'failed' });
    }
    throw new HttpError(404, 'Page not found.');
  } catch (error) { return failure(error); }
}
