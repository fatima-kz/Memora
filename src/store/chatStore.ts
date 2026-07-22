import { create } from 'zustand';
import type { ChatMessage } from '@/types';

function tempId(): string {
  return `local-${Date.now()}`;
}

interface ChatState {
  messages: ChatMessage[];
  hydrated: boolean;
  setMessages: (messages: ChatMessage[]) => void;
  addUserMessage: (content: string) => void;
  append: (message: ChatMessage) => void;
  clear: () => void;
}

export const useChatStore = create<ChatState>((set) => ({
  messages: [],
  hydrated: false,
  setMessages: (messages) => set({ messages, hydrated: true }),
  addUserMessage: (content) =>
    set((s) => ({
      messages: [
        ...s.messages,
        { id: tempId(), role: 'user', content, created_at: new Date().toISOString() },
      ],
    })),
  append: (message) => set((s) => ({ messages: [...s.messages, message] })),
  clear: () => set({ messages: [], hydrated: false }),
}));
