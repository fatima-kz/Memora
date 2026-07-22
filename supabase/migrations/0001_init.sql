-- Memora: initial schema
-- Tables, pgvector embeddings, RLS, storage bucket, and search RPCs.

create extension if not exists "pgcrypto";
create extension if not exists vector;

-- ============================================================================
-- Tables
-- ============================================================================

create table if not exists public.memories (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  text        text not null,
  summary     text,
  importance  smallint not null default 5 check (importance between 0 and 10),
  source      text not null default 'text' check (source in ('text', 'voice', 'photo')),
  media_path  text,
  created_at  timestamptz not null default now()
);

create table if not exists public.memory_metadata (
  memory_id  uuid primary key references public.memories (id) on delete cascade,
  people     text[] not null default '{}',
  topics     text[] not null default '{}',
  tasks      text[] not null default '{}',
  places     text[] not null default '{}'
);

create table if not exists public.memory_embeddings (
  memory_id  uuid primary key references public.memories (id) on delete cascade,
  embedding  vector(1536) not null
);

create table if not exists public.chat_messages (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references auth.users (id) on delete cascade,
  role        text not null check (role in ('user', 'assistant')),
  content     text not null,
  sources     jsonb,
  created_at  timestamptz not null default now()
);

create table if not exists public.memory_summaries (
  id            uuid primary key default gen_random_uuid(),
  user_id       uuid not null references auth.users (id) on delete cascade,
  period_start  date not null,
  period_end    date not null,
  summary       text not null,
  created_at    timestamptz not null default now(),
  unique (user_id, period_start, period_end)
);

-- ============================================================================
-- Indexes
-- ============================================================================

create index if not exists memories_user_created_idx
  on public.memories (user_id, created_at desc);

create index if not exists memory_metadata_topics_idx
  on public.memory_metadata using gin (topics);

create index if not exists memory_embeddings_embedding_idx
  on public.memory_embeddings using hnsw (embedding vector_cosine_ops);

create index if not exists chat_messages_user_created_idx
  on public.chat_messages (user_id, created_at desc);

-- ============================================================================
-- Row Level Security
-- ============================================================================

alter table public.memories enable row level security;
alter table public.memory_metadata enable row level security;
alter table public.memory_embeddings enable row level security;
alter table public.chat_messages enable row level security;
alter table public.memory_summaries enable row level security;

-- memories
create policy "memories: select own"  on public.memories for select using (auth.uid() = user_id);
create policy "memories: insert own"  on public.memories for insert with check (auth.uid() = user_id);
create policy "memories: update own"  on public.memories for update using (auth.uid() = user_id);
create policy "memories: delete own"  on public.memories for delete using (auth.uid() = user_id);

-- memory_metadata: scoped through memories
create policy "metadata: select own" on public.memory_metadata
  for select using (exists (select 1 from public.memories m where m.id = memory_id and m.user_id = auth.uid()));
create policy "metadata: insert own" on public.memory_metadata
  for insert with check (exists (select 1 from public.memories m where m.id = memory_id and m.user_id = auth.uid()));
create policy "metadata: delete own" on public.memory_metadata
  for delete using (exists (select 1 from public.memories m where m.id = memory_id and m.user_id = auth.uid()));

-- memory_embeddings: scoped through memories
create policy "embeddings: select own" on public.memory_embeddings
  for select using (exists (select 1 from public.memories m where m.id = memory_id and m.user_id = auth.uid()));
create policy "embeddings: insert own" on public.memory_embeddings
  for insert with check (exists (select 1 from public.memories m where m.id = memory_id and m.user_id = auth.uid()));
create policy "embeddings: delete own" on public.memory_embeddings
  for delete using (exists (select 1 from public.memories m where m.id = memory_id and m.user_id = auth.uid()));

-- chat_messages
create policy "chat: select own" on public.chat_messages for select using (auth.uid() = user_id);
create policy "chat: insert own" on public.chat_messages for insert with check (auth.uid() = user_id);
create policy "chat: delete own" on public.chat_messages for delete using (auth.uid() = user_id);

-- memory_summaries
create policy "summaries: select own" on public.memory_summaries for select using (auth.uid() = user_id);
create policy "summaries: insert own" on public.memory_summaries for insert with check (auth.uid() = user_id);
create policy "summaries: delete own" on public.memory_summaries for delete using (auth.uid() = user_id);

-- ============================================================================
-- Storage bucket (voice + photos, private, per-user folders)
-- ============================================================================

insert into storage.buckets (id, name, public)
values ('media', 'media', false)
on conflict (id) do nothing;

create policy "media: read own" on storage.objects
  for select using (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "media: insert own" on storage.objects
  for insert with check (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "media: update own" on storage.objects
  for update using (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "media: delete own" on storage.objects
  for delete using (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text);

-- ============================================================================
-- RPCs
-- ============================================================================

-- Semantic search over a user's memories. security invoker so RLS applies when
-- called from the app with the user session; the edge function passes p_user_id
-- explicitly (service role bypasses RLS) so it stays scoped to one user.
create or replace function public.match_memories(
  query_embedding vector(1536),
  p_user_id      uuid,
  match_count    int default 10
) returns table (
  id          uuid,
  text        text,
  summary     text,
  importance  smallint,
  created_at  timestamptz,
  people      text[],
  topics      text[],
  tasks       text[],
  places      text[],
  similarity  float
)
language sql stable security invoker
as $$
  select m.id, m.text, m.summary, m.importance, m.created_at,
         md.people, md.topics, md.tasks, md.places,
         1 - (e.embedding <=> query_embedding) as similarity
  from public.memories m
  join public.memory_embeddings e on e.memory_id = m.id
  left join public.memory_metadata md on md.memory_id = m.id
  where m.user_id = p_user_id
  order by e.embedding <=> query_embedding
  limit match_count;
$$;

-- Find memories similar to a given memory (used by Memory Detail screen).
create or replace function public.related_memories(
  p_memory_id  uuid,
  match_count  int default 5
) returns table (
  id          uuid,
  text        text,
  summary     text,
  created_at  timestamptz,
  similarity  float
)
language sql stable security invoker
as $$
  select m.id, m.text, m.summary, m.created_at,
         1 - (e.embedding <=> src.embedding) as similarity
  from public.memories m
  join public.memory_embeddings e on e.memory_id = m.id
  cross join public.memory_embeddings src
  where src.memory_id = p_memory_id
    and m.id <> p_memory_id
    and m.user_id = (select user_id from public.memories where id = p_memory_id)
  order by e.embedding <=> src.embedding
  limit match_count;
$$;

-- Recurring topics across a user's memories (powers the Discover screen).
create or replace function public.recurring_topics(
  p_user_id  uuid,
  min_count  int default 2,
  limit_n    int default 12
) returns table (
  topic       text,
  topic_count int,
  example     text
)
language sql stable security invoker
as $$
  with exploded as (
    select t.topic, md.memory_id
    from public.memory_metadata md
    join public.memories m on m.id = md.memory_id
    cross join lateral unnest(md.topics) as t(topic)
    where m.user_id = p_user_id
  ),
  counted as (
    select topic, count(*)::int as cnt
    from exploded
    group by topic
    having count(*) >= min_count
  ),
  examples as (
    select distinct on (e.topic) e.topic, mem.text
    from exploded e
    join public.memories mem on mem.id = e.memory_id
    where mem.user_id = p_user_id
    order by e.topic, mem.created_at desc
  )
  select c.topic, c.cnt as topic_count, ex.text as example
  from counted c
  left join examples ex on ex.topic = c.topic
  order by c.cnt desc
  limit limit_n;
$$;

-- Allow the anon/authenticated role to call these RPCs.
grant execute on function public.match_memories(vector, uuid, int) to authenticated;
grant execute on function public.related_memories(uuid, int) to authenticated;
grant execute on function public.recurring_topics(uuid, int, int) to authenticated;
