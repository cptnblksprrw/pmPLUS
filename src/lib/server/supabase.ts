import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';

export function configured() {
  return !!process.env.SUPABASE_URL && !!process.env.SUPABASE_PUBLISHABLE_KEY && !!process.env.APP_ORIGIN;
}
export async function supabase() {
  if (!configured()) throw new Error('Server configuration missing');
  const jar = await cookies();
  return createServerClient(process.env.SUPABASE_URL!, process.env.SUPABASE_PUBLISHABLE_KEY!, {
    cookieOptions: { httpOnly: true, secure: process.env.NODE_ENV === 'production' && !process.env.APP_ORIGIN?.startsWith('http://localhost'), sameSite: 'lax', path: '/' },
    cookies: {
      getAll: () => jar.getAll(),
      setAll: values => { for (const { name, value, options } of values) jar.set(name, value, options); },
    },
  });
}
