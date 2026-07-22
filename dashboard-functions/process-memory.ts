// ============================================================================
// Memora: process-memory function
// Paste this ENTIRE file into Supabase Dashboard → Edge Functions → New Function
// Name it: process-memory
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

async function transcribe(
  blob: Blob,
  filename = 'audio.m4a',
): Promise<string> {
  const form = new FormData();
  form.append('file', blob, filename);
  form.append('model', 'whisper-1');
  form.append('response_format', 'json');
  const res = await fetch(`${OPENAI_BASE}/audio/transcriptions`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${OPENAI_KEY()}` },
    body: form,
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Whisper failed (${res.status}): ${errText.slice(0, 500)}`);
  }
  const json = await res.json();
  return json.text as string;
}

function parseJSONLoose<T>(s: string): T {
  try { return JSON.parse(s) as T; } catch {}
  const match = s.match(/\{[\s\S]*\}/);
  if (match) {
    try { return JSON.parse(match[0]) as T; } catch {}
  }
  throw new Error('Could not parse JSON from model response');
}

// ── Function logic ───────────────────────────────────────────────────────────
interface ProcessBody {
  text?: string;
  source: 'text' | 'voice' | 'photo';
  audio_path?: string;
  media_path?: string;
}

interface Extraction {
  summary?: string;
  people?: unknown;
  topics?: unknown;
  tasks?: unknown;
  places?: unknown;
  importance?: unknown;
}

const SYSTEM_PROMPT = `You structure a personal memory. From the user's note, return JSON with keys:
- summary: one concise sentence capturing the essence
- people: array of full names mentioned (empty if none)
- topics: array of 1-4 short topic tags (empty if none)
- tasks: array of action items the user assigned themselves (empty if none)
- places: array of place names (empty if none)
- importance: integer 0-10 (how significant this memory is to the user's life)
Output ONLY JSON.`;

function asStringArray(v: unknown): string[] {
  if (!Array.isArray(v)) return [];
  return v.map((x) => String(x).trim()).filter(Boolean);
}

async function toArrayBuffer(data: unknown): Promise<ArrayBuffer> {
  if (data instanceof ArrayBuffer) return data;
  if (data instanceof Blob) return await data.arrayBuffer();
  return await (data as Blob).arrayBuffer();
}

Deno.serve((req: Request) =>
  run(req, async () => {
    const user = await requireUser(req);
    const body = (await req.json()) as ProcessBody;

    if (!body || !body.source) throw new Error('Missing source');
    let text = (body.text ?? '').trim();
    const sb = serviceClient();

    if (body.source === 'voice') {
      if (!body.audio_path) throw new Error('Missing audio_path');
      const { data, error } = await sb.storage.from('media').download(body.audio_path);
      if (error || !data) throw new Error('Could not load audio from storage');
      const arrayBuffer = await (data as Blob).arrayBuffer();
      if (arrayBuffer.byteLength === 0) throw new Error('Audio file is empty (0 bytes)');
      const blob = new Blob([arrayBuffer], { type: 'audio/m4a' });
      console.log(`Audio size: ${arrayBuffer.byteLength} bytes`);
      text = (await transcribe(blob, 'audio.m4a')).trim();
    }

    if (!text) throw new Error('Nothing to remember');

    const extractionRaw = await chat(
      [
        { role: 'system', content: SYSTEM_PROMPT },
        { role: 'user', content: text },
      ],
      { json: true, temperature: 0.2 },
    );
    const meta = parseJSONLoose<Extraction>(extractionRaw);
    const importance = Math.max(0, Math.min(10, Number(meta.importance) || 5));
    const summary = (meta.summary ?? '').trim() || text.slice(0, 120);

    const embeddingInput =
      `${summary}\nTopics: ${asStringArray(meta.topics).join(', ')}\nPeople: ${asStringArray(meta.people).join(', ')}`;
    const vector = await embed(embeddingInput);

    const { data: memory, error: insertErr } = await sb
      .from('memories')
      .insert({
        user_id: user.id,
        text,
        summary,
        importance,
        source: body.source,
        media_path: body.media_path ?? null,
      })
      .select('*, memory_metadata(*)')
      .single();
    if (insertErr || !memory) throw new Error(`Insert failed: ${insertErr?.message ?? 'unknown'}`);

    await sb.from('memory_metadata').insert({
      memory_id: memory.id,
      people: asStringArray(meta.people),
      topics: asStringArray(meta.topics),
      tasks: asStringArray(meta.tasks),
      places: asStringArray(meta.places),
    });

    await sb.from('memory_embeddings').insert({
      memory_id: memory.id,
      embedding: vector,
    });

    return { memory };
  }),
);
