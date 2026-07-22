// ============================================================================
// Memora: daily-summary function
// Paste this ENTIRE file into Supabase Dashboard → Edge Functions → New Function
// Name it: daily-summary
// ============================================================================

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

// ── HTTP helpers ────────────────────────────────────────────────────────────
const corsHeaders: Record<string, string> = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

function jsonResponse(body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'Content-Type': 'application/json', ...corsHeaders },
  });
}

function errorResponse(status: number, message: string): Response {
  return new Response(JSON.stringify({ error: message }), {
    status,
    headers: { 'Content-Type': 'application/json', ...corsHeaders },
  });
}

class HttpError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

function run(req: Request, handler: (req: Request) => Promise<unknown>): Promise<Response> {
  if (req.method === 'OPTIONS') {
    return Promise.resolve(new Response('ok', { headers: corsHeaders, status: 200 }));
  }
  return handler(req)
    .then((body) => jsonResponse(body))
    .catch((e: unknown) => {
      const status = e instanceof HttpError ? e.status : 500;
      const message = e instanceof Error ? e.message : 'Server error';
      return errorResponse(status, message);
    });
}

// ── Supabase client helpers ──────────────────────────────────────────────────
function serviceClient() {
  return createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    { auth: { persistSession: false, autoRefresh: false } },
  );
}

function userClient(token: string) {
  return createClient(
    Deno.env.get('SUPABASE_URL')!,
    Deno.env.get('SUPABASE_ANON_KEY')!,
    {
      global: { headers: { Authorization: `Bearer ${token}` } },
      auth: { persistSession: false, autoRefresh: false },
    },
  );
}

// ── Auth helper ──────────────────────────────────────────────────────────────
async function requireUser(req: Request) {
  const auth = req.headers.get('Authorization') ?? '';
  if (!auth.startsWith('Bearer ')) throw new HttpError(401, 'Missing auth token');
  const token = auth.slice(7);
  const supabase = userClient(token);
  const { data, error } = await supabase.auth.getUser(token);
  if (error || !data.user) throw new HttpError(401, 'Invalid or expired session');
  return data.user;
}

// ── OpenAI helpers ───────────────────────────────────────────────────────────
const OPENAI_KEY = () => Deno.env.get('OPENAI_API_KEY')!;
const OPENAI_BASE = 'https://api.openai.com/v1';

interface ChatMsg {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

async function chat(
  messages: ChatMsg[],
  opts: { model?: string; json?: boolean; temperature?: number } = {},
): Promise<string> {
  const res = await fetch(`${OPENAI_BASE}/chat/completions`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${OPENAI_KEY()}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: opts.model ?? 'gpt-4o-mini',
      messages,
      temperature: opts.temperature ?? 0.4,
      ...(opts.json ? { response_format: { type: 'json_object' } } : {}),
    }),
  });
  if (!res.ok) throw new Error(`Chat failed: ${(await res.text()).slice(0, 200)}`);
  const json = await res.json();
  return json.choices[0].message.content as string;
}

// ── Function logic ───────────────────────────────────────────────────────────
Deno.serve((req: Request) =>
  run(req, async () => {
    const user = await requireUser(req);
    const sb = serviceClient();

    const start = new Date();
    start.setUTCHours(0, 0, 0, 0);
    const end = new Date(start);
    end.setUTCDate(start.getUTCDate() + 1);
    const today = start.toISOString().slice(0, 10);

    const { data: memories } = await sb
      .from('memories')
      .select('text, summary')
      .eq('user_id', user.id)
      .gte('created_at', start.toISOString())
      .lt('created_at', end.toISOString())
      .order('created_at', { ascending: true });

    const list = (memories ?? []) as { text: string; summary: string | null }[];

    if (list.length === 0) {
      return { summary: "You didn't record anything today.", count: 0 };
    }

    const lines = list.map((m) => `- ${m.summary || m.text}`).join('\n');
    const summary = await chat(
      [
        {
          role: 'system',
          content:
            "Summarize the user's day from their memories into a short, warm recap. " +
            'Begin with "Today you", then list the highlights as bullets, then a one-line overall note.',
        },
        { role: 'user', content: lines },
      ],
      { temperature: 0.4 },
    );

    await sb
      .from('memory_summaries')
      .upsert(
        { user_id: user.id, period_start: today, period_end: today, summary },
        { onConflict: 'user_id,period_start,period_end' },
      );

    return { summary, count: list.length };
  }),
);
