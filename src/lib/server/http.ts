import { NextResponse } from 'next/server';
import { supabase } from './supabase';
import type { Staff } from '../model';
export class HttpError extends Error { constructor(public status: number, message: string) { super(message); } }
export function checkOrigin(request: Request) {
  if (!process.env.APP_ORIGIN || request.headers.get('origin') !== new URL(process.env.APP_ORIGIN).origin)
    throw new HttpError(403, 'Request origin is not allowed.');
}
export async function session(cap?: keyof Staff) {
  const db = await supabase();
  const { data: { user }, error } = await db.auth.getUser();
  if (error || !user) throw new HttpError(401, 'Please sign in again.');
  const { data: staff } = await db.from('staff').select('*').eq('id', user.id).single();
  if (!staff?.active || !staff.job_read || (cap && !staff[cap])) throw new HttpError(403, 'Your account does not have access.');
  return { db, staff: staff as Staff };
}
export function json(data: unknown, status = 200) { return NextResponse.json(data, { status, headers: { 'Cache-Control': 'private, no-store' } }); }
export function failure(error: unknown) {
  if (error instanceof HttpError) return json({ error: error.message }, error.status);
  // Never log request bodies, auth tokens, PDF data, or provider error details.
  return json({ error: 'The request could not be completed. Please retry; contact the project owner if it continues.' }, 500);
}
export function dbError(error: { code?: string } | null) {
  if (!error) return;
  if (error.code === 'PT409' || error.code === '40001') throw new HttpError(409, 'Another person saved this job. Your unsaved entry is still here. Reload the latest job and review before saving again.');
  if (error.code === 'PT422') throw new HttpError(422, 'A linked portion or material must stay in the jacket. Your changes are unsaved. Reload the job to restore the removed item.');
  if (error.code === '42501') throw new HttpError(403, 'Your account does not have access.');
  if (error.code === 'P0002') throw new HttpError(404, 'Job not found.');
  if (['22023','23514','22007','22008','22P02','23505','23503'].includes(error.code || '')) throw new HttpError(400, 'Some fields are invalid. Check quantities, units, dates, and required labels.');
  throw new Error('Database operation failed');
}
export async function boundedJson(request: Request) {
  const reader = request.body?.getReader();
  if (!reader) throw new HttpError(400, 'Invalid request.');
  const chunks: Uint8Array[] = []; let size = 0;
  while (true) {
    const { value, done } = await reader.read(); if (done) break;
    size += value.length;
    if (size > 300_000) { await reader.cancel(); throw new HttpError(413, 'This job is too large.'); }
    chunks.push(value);
  }
  const text = Buffer.concat(chunks).toString('utf8');
  try { return JSON.parse(text); } catch { throw new HttpError(400, 'Invalid request.'); }
}
