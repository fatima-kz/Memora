// ============================================================================
// Memora: chat function
// Paste this ENTIRE file into Supabase Dashboard → Edge Functions → New Function
// Name it: chat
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

async function embed(text: string, model = 'text-embedding-3-small'): Promise<number[]> {
  const res = await fetch(`${OPENAI_BASE}/embeddings`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${OPENAI_KEY()}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model, input: text }),
  });
  if (!res.ok) throw new Error(`Embeddings failed: ${(await res.text()).slice(0, 200)}`);
  const json = await res.json();
  return json.data[0].embedding as number[];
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
interface MatchRow {
  id: string;
  text: string;
  summary: string | null;
  created_at: string;
  people: string[];
  topics: string[];
  tasks: string[];
  places: string[];
  similarity: number;
}

Deno.serve((req: Request) =>
  run(req, async () => {
    const user = await requireUser(req);
    const { question } = (await req.json()) as { question?: string };
    if (!question || !question.trim()) throw new Error('Missing question');
    const q = question.trim();
    const sb = serviceClient();

    const qvec = await embed(q);
    const { data: matches } = await sb.rpc('match_memories', {
      query_embedding: qvec,
      p_user_id: user.id,
      match_count: 10,
    });

    const { data: summaries } = await sb
      .from('memory_summaries')
      .select('period_start, period_end, summary')
      .eq('user_id', user.id)
      .order('period_end', { ascending: false })
      .limit(5);

    const { data: history } = await sb
      .from('chat_messages')
      .select('role, content')
      .eq('user_id', user.id)
      .order('created_at', { ascending: true })
      .limit(10);

    const matchList = (matches ?? []) as MatchRow[];

    const memoryContext = matchList
      .map((m, i) => {
        const date = m.created_at ? m.created_at.slice(0, 10) : '';
        const topics = m.topics && m.topics.length ? ` (topics: ${m.topics.join(', ')})` : '';
        return `[${i + 1}] ${date} — ${m.summary || m.text}${topics}`;
      })
      .join('\n');

    const summaryContext = (summaries ?? [])
      .map((s: { period_start: string; period_end: string; summary: string }) =>
        `${s.period_start} → ${s.period_end}: ${s.summary}`)
      .join('\n');

    const system =
      `You are Memora, the user's personal memory assistant. Answer using ONLY the user's memories below. ` +
      `If there isn't enough to answer, say you don't have that memory yet. Be concise, warm, and specific — ` +
      `reference what was actually saved.\n\n` +
      `Recent period summaries:\n${summaryContext || '(none)'}\n\n` +
      `Relevant memories (most similar first):\n${memoryContext || '(none)'}`;

    const historyMsgs = ((history ?? []) as { role: 'user' | 'assistant'; content: string }[]).map(
      (h): ChatMsg => ({ role: h.role, content: h.content }),
    );

    const msgs: ChatMsg[] = [
      { role: 'system', content: system },
      ...historyMsgs,
      { role: 'user', content: q },
    ];

    const answer = await chat(msgs, { temperature: 0.3 });

    const sources = matchList.map((m) => ({
      id: m.id,
      text: m.text,
      summary: m.summary,
      similarity: m.similarity,
      created_at: m.created_at,
    }));

    await sb.from('chat_messages').insert([
      { user_id: user.id, role: 'user', content: q },
      { user_id: user.id, role: 'assistant', content: answer, sources },
    ]);

    return { answer, sources };
  }),
);
