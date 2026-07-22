import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const url = () => {
  const v = Deno.env.get('SUPABASE_URL');
  if (!v) throw new Error('SUPABASE_URL not set');
  return v;
};
const serviceKey = () => {
  const v = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!v) throw new Error('SUPABASE_SERVICE_ROLE_KEY not set');
  return v;
};
const anonKey = () => {
  const v = Deno.env.get('SUPABASE_ANON_KEY');
  if (!v) throw new Error('SUPABASE_ANON_KEY not set');
  return v;
};

/** Service-role client: bypasses RLS. Use only for operations scoped by user.id. */
export function serviceClient() {
  return createClient(url(), serviceKey(), {
    auth: { persistSession: false, autoRefresh: false },
  });
}

/** Client that acts as a specific user (for auth.getUser verification). */
export function userClient(token: string) {
  return createClient(url(), anonKey(), {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefresh: false },
  });
}
