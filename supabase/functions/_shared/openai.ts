const KEY = () => {
  const v = Deno.env.get('OPENAI_API_KEY');
  if (!v) throw new Error('OPENAI_API_KEY not set');
  return v;
};
const BASE = 'https://api.openai.com/v1';

export interface ChatMsg {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export async function embed(text: string, model = 'text-embedding-3-small'): Promise<number[]> {
  const res = await fetch(`${BASE}/embeddings`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${KEY()}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ model, input: text }),
  });
  if (!res.ok) throw new Error(`Embeddings failed: ${(await res.text()).slice(0, 200)}`);
  const json = await res.json();
  return json.data[0].embedding as number[];
}

export async function chat(
  messages: ChatMsg[],
  opts: { model?: string; json?: boolean; temperature?: number } = {},
): Promise<string> {
  const res = await fetch(`${BASE}/chat/completions`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${KEY()}`, 'Content-Type': 'application/json' },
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

export async function transcribe(
  arrayBuffer: ArrayBuffer,
  filename = 'audio.m4a',
  contentType = 'audio/m4a',
): Promise<string> {
  const form = new FormData();
  form.append('file', new Blob([arrayBuffer], { type: contentType }), filename);
  form.append('model', 'whisper-1');
  form.append('response_format', 'json');
  const res = await fetch(`${BASE}/audio/transcriptions`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${KEY()}` },
    body: form,
  });
  if (!res.ok) throw new Error(`Whisper failed: ${(await res.text()).slice(0, 200)}`);
  const json = await res.json();
  return json.text as string;
}

/** Parse JSON from a model response, tolerating surrounding prose. */
export function parseJSONLoose<T>(s: string): T {
  try {
    return JSON.parse(s) as T;
  } catch {
    // ignore
  }
  const match = s.match(/\{[\s\S]*\}/);
  if (match) {
    try {
      return JSON.parse(match[0]) as T;
    } catch {
      // ignore
    }
  }
  throw new Error('Could not parse JSON from model response');
}
