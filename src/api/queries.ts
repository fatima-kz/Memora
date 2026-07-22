import { useQuery, type UseQueryResult } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { useAuthStore } from '@/store/authStore';
import { qk } from '@/api/keys';
import type {
  ChatMessage,
  Memory,
  MemorySummary,
  RecurringTopic,
} from '@/types';

interface RawMemoryRow {
  id: string;
  user_id: string;
  text: string;
  summary: string | null;
  importance: number;
  source: Memory['source'];
  media_path: string | null;
  created_at: string;
  memory_metadata?: Array<{
    people: string[];
    topics: string[];
    tasks: string[];
    places: string[];
  }> | null;
}

function normalizeMemory(row: RawMemoryRow): Memory {
  const meta = row.memory_metadata;
  return {
    id: row.id,
    user_id: row.user_id,
    text: row.text,
    summary: row.summary,
    importance: row.importance,
    source: row.source,
    media_path: row.media_path,
    created_at: row.created_at,
    metadata: Array.isArray(meta) ? meta[0] ?? null : (meta ?? null),
  };
}

export function useMemories(): UseQueryResult<Memory[], Error> {
  return useQuery<Memory[]>({
    queryKey: qk.memories,
    queryFn: async (): Promise<Memory[]> => {
      const { data, error } = await supabase
        .from('memories')
        .select('*, memory_metadata(*)')
        .order('created_at', { ascending: false })
        .limit(200);
      if (error) throw error;
      return (data as RawMemoryRow[]).map(normalizeMemory);
    },
  });
}

export function useMemory(id?: string): UseQueryResult<Memory, Error> {
  return useQuery<Memory>({
    queryKey: qk.memory(id ?? ''),
    enabled: Boolean(id),
    queryFn: async (): Promise<Memory> => {
      const { data, error } = await supabase
        .from('memories')
        .select('*, memory_metadata(*)')
        .eq('id', id as string)
        .single();
      if (error) throw error;
      return normalizeMemory(data as RawMemoryRow);
    },
  });
}

export interface RelatedMemory {
  id: string;
  text: string;
  summary: string | null;
  created_at: string;
  similarity: number;
}

export function useRelatedMemories(id?: string): UseQueryResult<RelatedMemory[], Error> {
  return useQuery<RelatedMemory[]>({
    queryKey: qk.related(id ?? ''),
    enabled: Boolean(id),
    queryFn: async (): Promise<RelatedMemory[]> => {
      const { data, error } = await supabase.rpc('related_memories', {
        p_memory_id: id as string,
        match_count: 5,
      });
      if (error) throw error;
      return (data ?? []) as RelatedMemory[];
    },
  });
}

export function useChatHistory(): UseQueryResult<ChatMessage[], Error> {
  return useQuery<ChatMessage[]>({
    queryKey: qk.chat,
    queryFn: async (): Promise<ChatMessage[]> => {
      const { data, error } = await supabase
        .from('chat_messages')
        .select('*')
        .order('created_at', { ascending: true })
        .limit(50);
      if (error) throw error;
      return (data ?? []) as ChatMessage[];
    },
  });
}

export function useSummaries(): UseQueryResult<MemorySummary[], Error> {
  return useQuery<MemorySummary[]>({
    queryKey: qk.summaries,
    queryFn: async (): Promise<MemorySummary[]> => {
      const { data, error } = await supabase
        .from('memory_summaries')
        .select('*')
        .order('period_end', { ascending: false })
        .limit(20);
      if (error) throw error;
      return (data ?? []) as MemorySummary[];
    },
  });
}

export function useDiscover(): UseQueryResult<RecurringTopic[], Error> {
  const user = useAuthStore((s) => s.user);
  return useQuery<RecurringTopic[]>({
    queryKey: qk.discover,
    enabled: Boolean(user),
    queryFn: async (): Promise<RecurringTopic[]> => {
      const { data, error } = await supabase.rpc('recurring_topics', {
        p_user_id: user!.id,
        min_count: 2,
        limit_n: 12,
      });
      if (error) throw error;
      return (data ?? []) as RecurringTopic[];
    },
  });
}
