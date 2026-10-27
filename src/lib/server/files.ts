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
