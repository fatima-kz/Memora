import { supabase } from '@/lib/supabase';

/**
 * Invoke a Supabase Edge Function using the current user's session token
 * (supabase-js attaches the access token automatically). Surfaces the
 * function's own error message when present.
 */
export async function invokeFunction<T>(name: string, body: unknown): Promise<T> {
  const { data, error } = await supabase.functions.invoke<T>(name, { body: body as never });

  if (error) {
    let message = error.message;
    try {
      const ctx = (error as { context?: { json?: () => Promise<unknown> } }).context;
      if (ctx && typeof ctx.json === 'function') {
        const j = (await ctx.json()) as { error?: string } | undefined;
        if (j?.error) message = j.error;
      }
    } catch {
      // ignore parse failure
    }
    throw new Error(message);
  }

  return data as T;
}
