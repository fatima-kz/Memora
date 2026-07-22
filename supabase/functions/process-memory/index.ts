import { run } from '../_shared/http.ts';
import { requireUser } from '../_shared/auth.ts';
import { serviceClient } from '../_shared/supabase.ts';
import { chat, embed, parseJSONLoose, transcribe } from '../_shared/openai.ts';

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
  // supabase-js in Deno returns a Blob; fall back to casting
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
      const arrayBuffer = await toArrayBuffer(data);
      text = (await transcribe(arrayBuffer)).trim();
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
