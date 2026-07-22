import { run } from '../_shared/http.ts';
import { requireUser } from '../_shared/auth.ts';
import { serviceClient } from '../_shared/supabase.ts';
import { chat, embed, type ChatMsg } from '../_shared/openai.ts';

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

    // 1. Embed the question and find similar memories (two-stage: summaries + originals)
    const qvec = await embed(q);
    const { data: matches } = await sb.rpc('match_memories', {
      query_embedding: qvec,
      p_user_id: user.id,
      match_count: 10,
    });

    // 2. Pull recent period summaries for broader context
    const { data: summaries } = await sb
      .from('memory_summaries')
      .select('period_start, period_end, summary')
      .eq('user_id', user.id)
      .order('period_end', { ascending: false })
      .limit(5);

    // 3. Pull recent chat history for conversation continuity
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

    // Persist the conversation turn
    await sb.from('chat_messages').insert([
      { user_id: user.id, role: 'user', content: q },
      { user_id: user.id, role: 'assistant', content: answer, sources },
    ]);

    return { answer, sources };
  }),
);
