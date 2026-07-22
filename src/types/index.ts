export type MemorySource = 'text' | 'voice' | 'photo';

export interface MemoryMetadata {
  people: string[];
  topics: string[];
  tasks: string[];
  places: string[];
}

export interface Memory {
  id: string;
  user_id: string;
  text: string;
  summary: string | null;
  importance: number;
  source: MemorySource;
  media_path: string | null;
  created_at: string;
  metadata?: MemoryMetadata | null;
}

export interface MemoryWithSimilarity extends Memory {
  similarity: number;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  sources?: ChatSource[];
  created_at: string;
}

export interface ChatSource {
  id: string;
  text: string;
  summary: string | null;
  similarity: number;
  created_at: string;
}

export interface MemorySummary {
  id: string;
  period_start: string;
  period_end: string;
  summary: string;
  created_at: string;
}

export interface RecurringTopic {
  topic: string;
  topic_count: number;
  example: string;
}

export interface ProcessMemoryResponse {
  memory: Memory;
}

export interface ChatResponse {
  answer: string;
  sources: ChatSource[];
}

export interface DailySummaryResponse {
  summary: string;
  count: number;
}

export interface DiscoverResponse {
  topics: RecurringTopic[];
}

export type MemoryDayGroup = {
  label: string;
  memories: Memory[];
};
