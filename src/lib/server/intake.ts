import { createHash } from 'node:crypto';
import { canUseIntake, type IntakeSource } from '../intake';
import { dbError, HttpError, session } from './http';

const provider = 'http://127.0.0.1:54329';

export function syntheticIntakeEnabled() {
  return process.env.PMPLUS_SYNTHETIC_INTAKE === '1'
    && process.env.SUPABASE_URL === provider
    && process.env.SUPABASE_PUBLISHABLE_KEY === 'synthetic-test-only'
    && process.env.APP_ORIGIN === 'http://localhost:3100'
    && !!process.env.PMPLUS_SYNTHETIC_VERIFIER_TOKEN;
}

export async function intakeSession() {
  if (!syntheticIntakeEnabled()) throw new HttpError(404, 'Synthetic PDF intake is disabled.');
  const auth = await session();
  if (!canUseIntake(auth.staff)) throw new HttpError(403, 'Your account does not have access to PDF intake.');
  return auth;
}

export type IntakeDatabase = Awaited<ReturnType<typeof session>>['db'];

export async function intakeSource(db: IntakeDatabase, id: string): Promise<IntakeSource> {
  const { data, error } = await db.from('intake_sources').select('*').eq('id', id).maybeSingle();
  dbError(error);
  if (!data) throw new HttpError(404, 'Intake source not found.');
  return data;
}

export async function syntheticCall(db: IntakeDatabase, action: string, body?: unknown) {
  if (!syntheticIntakeEnabled()) throw new HttpError(404, 'Synthetic PDF intake is disabled.');
  const { data } = await db.auth.getSession();
  if (!data.session) throw new HttpError(401, 'Please sign in again.');
  return fetch(`${provider}/synthetic/${action}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${data.session.access_token}`,
      'X-Synthetic-Verifier': process.env.PMPLUS_SYNTHETIC_VERIFIER_TOKEN!,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    cache: 'no-store',
    redirect: 'error',
    signal: AbortSignal.timeout(10_000),
  }).catch(() => null);
}

export async function verifyStoredSource(db: IntakeDatabase, id: string) {
  const response = await syntheticCall(db, `verify/${id}`);

  if (response?.ok) return intakeSource(db, id);
  if (response?.status === 403) throw new HttpError(403, 'Your account does not have access to PDF intake.');
  if (response?.status === 409) throw new HttpError(409, 'The upload is pending. Retry with the same PDF or check the stored upload.');
  if (response?.status === 422) throw new HttpError(422, 'The stored PDF failed verification. Use a supported synthetic fixture or continue with manual intake.');
  throw new HttpError(503, 'Verification is temporarily unavailable. The pending upload can be checked again.');
}

export async function verifiedPdfBytes(db: IntakeDatabase, source: Pick<IntakeSource, 'object_key' | 'byte_size' | 'sha256'>, signal = AbortSignal.timeout(10_000)) {
  const download = await db.storage.from('job-pdfs').download(source.object_key, {}, { cache: 'no-store', signal });
  if (download.error || !download.data || download.data.size !== source.byte_size)
    throw new HttpError(503, 'The verified PDF is temporarily unavailable.');
  const bytes = Buffer.from(await download.data.arrayBuffer());
  if (createHash('sha256').update(bytes).digest('hex') !== source.sha256)
    throw new HttpError(503, 'The stored PDF could not be verified.');
  return bytes;
}
