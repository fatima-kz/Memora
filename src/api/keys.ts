export const qk = {
  memories: ['memories'] as const,
  memory: (id: string) => ['memories', id] as const,
  related: (id: string) => ['memories', id, 'related'] as const,
  chat: ['chat'] as const,
  summaries: ['summaries'] as const,
  discover: ['discover'] as const,
};
