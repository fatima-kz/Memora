# Memora

An AI that remembers everything you tell it — and lets you have a conversation with your own life.

Capture a note (text, voice, or photo). Memora's AI understands it, structures it, and embeds it. Later, ask a question in the chat and Memora answers from **your own memories** using semantic search.

```
React Native (Expo) app  →  Supabase (Auth · Postgres · pgvector · Storage)  →  AI Edge Functions
```

The app is just the interface. The AI module (Supabase Edge Functions) handles all intelligence: Whisper transcription, GPT understanding/answers, and embeddings for semantic search.

---

## What you need

- **Node** 18+ (Node 22 used in dev)
- **Expo Go** on your phone (for running the app)
- A **Supabase** project — [supabase.com](https://supabase.com)
- An **OpenAI** API key with access to `gpt-4o-mini`, `text-embedding-3-small`, and `whisper-1`
- The **Supabase CLI**: `npm i -g supabase`

---

## 1. Supabase setup

1. Create a new Supabase project.
2. Enable pgvector: **Database → Extensions → enable `vector`**.
3. Get your keys from **Project Settings → API**:
   - Project URL
   - `anon` public key
   - `service_role` secret key
4. Link the CLI and apply the migration:

```bash
supabase link --project-ref <your-project-ref>
supabase db push
```

This creates tables (`memories`, `memory_metadata`, `memory_embeddings`, `chat_messages`, `memory_summaries`), RLS policies, the private `media` storage bucket, and the search RPCs (`match_memories`, `related_memories`, `recurring_topics`).

> To run the DB locally instead: `supabase db reset` (uses `supabase/config.toml` + `migrations/`).

---

## 2. App environment

Copy `.env.example` to `.env` and fill in the public keys (Expo exposes anything prefixed with `EXPO_PUBLIC_`):

```bash
cp .env.example .env
```

```
EXPO_PUBLIC_SUPABASE_URL=https://YOUR-PROJECT.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=your-anon-public-key
```

---

## 3. Edge Function secrets

These stay server-side. Set them with the Supabase CLI (never commit them):

```bash
supabase secrets set OPENAI_API_KEY=sk-...
supabase secrets set SUPABASE_URL=https://YOUR-PROJECT.supabase.co
supabase secrets set SUPABASE_SERVICE_ROLE_KEY=eyJ...      # your service_role key
supabase secrets set SUPABASE_ANON_KEY=your-anon-public-key
```

---

## 4. Deploy the AI module (Edge Functions)

```bash
npm run functions:deploy
```

This deploys three functions:

| Function | Job |
| --- | --- |
| `process-memory` | On save: transcribe voice (Whisper) → extract summary/people/topics/tasks/places/importance (GPT) → embed → store. |
| `chat` | Embed the question → vector-search relevant memories (+ recent summaries for context) → GPT answers from them. |
| `daily-summary` | Summarize today's memories into one recap and store it. |

JWT verification is on — the app sends the user's token automatically, so each call is scoped to the signed-in user.

---

## 5. Run the app

```bash
npm install
npm start
```

Scan the QR with **Expo Go**. Sign up with email + password, then start adding memories.

---

## How it works

1. **Add a memory** (text / hold-to-record voice / photo). Voice is uploaded to private Storage, transcribed by Whisper, then run through the same pipeline.
2. **On save**, GPT returns structured metadata and a one-line summary; the memory is embedded (`text-embedding-3-small`) and stored in `pgvector`.
3. **Timeline** groups everything by day. Tap a memory to see its summary, extracted details, and **related memories** (vector similarity).
4. **Ask AI** embeds your question, finds the most similar memories (plus recent period summaries), and GPT answers only from those.
5. **Summarize today** (Home) generates a daily recap stored in `memory_summaries`. These summaries are also fed into chat as broad context — so as your library grows, the AI first scans summaries, then pulls only the relevant originals.
6. **Discover** (Settings) shows recurring topics mined from your metadata.

All data is scoped to your user via Row Level Security.

---

## Project structure

```
App.tsx                     # Root: providers + auth gate + navigation
src/
  navigation/               # Tab + root stack navigators, global types
  screens/                  # Home, AddMemory, Timeline, MemoryDetail, Chat, Settings, Auth
  components/               # MemoryCard, QuickAdd, VoiceRecorder, ChatBubble, …
  api/                      # React Query queries/mutations + Supabase invoke helper
  store/                    # Zustand stores (auth, chat)
  lib/                      # supabase client, audio, storage, date formatting
  theme/                    # colors
  types/                    # shared TS types
supabase/
  config.toml
  migrations/0001_init.sql  # schema, pgvector, RLS, storage, RPCs
  functions/
    _shared/                # http, supabase, auth, openai helpers
    process-memory/         # understand + embed on save
    chat/                   # semantic search + GPT answer
    daily-summary/          # daily recap
```

---

## Scripts

| Command | What it does |
| --- | --- |
| `npm start` | Start Expo (Expo Go) |
| `npm run typecheck` | TypeScript check (app only; Deno functions are separate) |
| `npm run db:push` | Push migrations to linked Supabase project |
| `npm run functions:deploy` | Deploy all Edge Functions |
| `npm run functions:serve` | Run functions locally with the Supabase CLI |

---

## Notes

- Voice recording uses `expo-av` and works in Expo Go. Audio is uploaded to the private `media` bucket under a per-user folder; playback in Memory Detail uses short-lived signed URLs.
- Models default to `gpt-4o-mini` / `text-embedding-3-small` / `whisper-1` for cost and speed. Change them in `supabase/functions/_shared/openai.ts`.
- Embedding dimension is 1536 to match `text-embedding-3-small`. If you switch embedding models, update the `vector(1536)` column and RPC signature.
```
