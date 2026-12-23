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

type Database = Awaited<ReturnType<typeof session>>['db'];

export async function intakeSource(db: Database, id: string): Promise<IntakeSource> {
  const { data, error } = await db.from('intake_sources').select('*').eq('id', id).maybeSingle();
  dbError(error);
  if (!data) throw new HttpError(404, 'Intake source not found.');
  return data;
}

export async function verifyStoredSource(db: Database, id: string) {
  const { data } = await db.auth.getSession();
  if (!data.session) throw new HttpError(401, 'Please sign in again.');
  const response = await fetch(`${provider}/synthetic/verify/${id}`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${data.session.access_token}`,
      'X-Synthetic-Verifier': process.env.PMPLUS_SYNTHETIC_VERIFIER_TOKEN!,
    },
    cache: 'no-store',
    redirect: 'error',
    signal: AbortSignal.timeout(10_000),
  }).catch(() => null);

  if (response?.ok) return intakeSource(db, id);
  if (response?.status === 403) throw new HttpError(403, 'Your account does not have access to PDF intake.');
  if (response?.status === 409) throw new HttpError(409, 'The upload is pending. Retry with the same PDF or check the stored upload.');
  if (response?.status === 422) throw new HttpError(422, 'The stored PDF failed verification. Use a supported synthetic fixture or continue with manual intake.');
  throw new HttpError(503, 'Verification is temporarily unavailable. The pending upload can be checked again.');
}
