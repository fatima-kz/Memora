import type { User } from 'https://esm.sh/@supabase/supabase-js@2';
import { userClient } from './supabase.ts';
import { HttpError } from './http.ts';

/** Extract and verify the calling user from the Authorization header. */
export async function requireUser(req: Request): Promise<User> {
  const auth = req.headers.get('Authorization') ?? '';
  if (!auth.startsWith('Bearer ')) throw new HttpError(401, 'Missing auth token');
  const token = auth.slice(7);
  const supabase = userClient(token);
  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data.user) throw new HttpError(401, 'Invalid or expired session');
  return data.user;
}
