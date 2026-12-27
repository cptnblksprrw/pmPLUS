import { createHash } from 'node:crypto';
import { HttpError } from './http';
export const MAX_PDF = 20 * 1024 * 1024;
export function validatePdf(bytes: Uint8Array, name: string, type: string) {
  if (bytes.length < 10 || bytes.length > MAX_PDF) throw new HttpError(400, 'Choose a PDF up to 20 MiB.');
  if (!name.toLowerCase().endsWith('.pdf') || type !== 'application/pdf' || Buffer.from(bytes.subarray(0,5)).toString() !== '%PDF-' || !Buffer.from(bytes.subarray(-1024)).includes(Buffer.from('%%EOF')))
    throw new HttpError(400, 'This file is not a supported PDF. Choose the original PDF export.');
  return createHash('sha256').update(bytes).digest('hex');
}
export function safeFilename(name: string) {
  const base = name.replace(/[^a-zA-Z0-9._ -]/g, '_').replace(/^\.+/, '').slice(0,170);
  return base.toLowerCase().endsWith('.pdf') ? base : `${base || 'source'}.pdf`;
}

export async function readUpload(request: Request) {
  const reader = request.body?.getReader();
  if (!reader) throw new HttpError(400, 'Choose a PDF.');
  const chunks: Uint8Array[] = [];
  let size = 0;
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.length;
    if (size > MAX_PDF) {
      await reader.cancel();
      throw new HttpError(413, 'Choose a PDF up to 20 MiB.');
    }
    chunks.push(value);
  }
  const bytes = Buffer.concat(chunks);
  let filename: string;
  try { filename = decodeURIComponent(request.headers.get('x-filename') || 'source.pdf'); }
  catch { throw new HttpError(400, 'Invalid filename.'); }
  const hash = validatePdf(bytes, filename, request.headers.get('content-type') || '');
  return { bytes, filename: safeFilename(filename), hash };
}

export function pdfResponse(bytes: Buffer, filename: string) {
  return new Response(new Uint8Array(bytes), { headers: {
    'Content-Type': 'application/pdf', 'Content-Disposition': `attachment; filename="${safeFilename(filename)}"`,
    'Content-Length': String(bytes.length), 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff',
  } });
}
