import { run } from '../_shared/http.ts';
import { requireUser } from '../_shared/auth.ts';
import { serviceClient } from '../_shared/supabase.ts';
import { chat } from '../_shared/openai.ts';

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

    // Store the summary (upsert so re-summarizing today replaces it)
    await sb
      .from('memory_summaries')
      .upsert(
        { user_id: user.id, period_start: today, period_end: today, summary },
        { onConflict: 'user_id,period_start,period_end' },
      );

    return { summary, count: list.length };
  }),
);
