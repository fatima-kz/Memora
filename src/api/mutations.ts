import { useMutation, useQueryClient } from '@tanstack/react-query';
import { supabase } from '@/lib/supabase';
import { invokeFunction } from '@/api/client';
import { qk } from '@/api/keys';
import { useAuthStore } from '@/store/authStore';
import { audioContentType } from '@/lib/audio';
import { uploadBase64 } from '@/lib/storage';
import type {
  ChatResponse,
  DailySummaryResponse,
  MemorySource,
  ProcessMemoryResponse,
} from '@/types';

export type SaveMemoryInput =
  | { kind: 'text'; text: string }
  | { kind: 'voice'; fileUri: string }
  | { kind: 'photo'; fileUri: string; text: string };

export function useSaveMemory() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (input: SaveMemoryInput) => {
      const user = useAuthStore.getState().user;
      if (!user) throw new Error('Not signed in');

      if (input.kind === 'text') {
        const text = input.text.trim();
        if (!text) throw new Error('Nothing to save');
        const res = await invokeFunction<ProcessMemoryResponse>('process-memory', {
          source: 'text' as MemorySource,
          text,
        });
        return res.memory;
      }

      if (input.kind === 'voice') {
        try {
          const { readAsStringAsync } = await import('expo-file-system/legacy');
          const base64 = await readAsStringAsync(input.fileUri, { encoding: 'base64' as never });
          if (!base64) throw new Error('Recording file is empty');
          let path: string;
          try {
            path = await uploadBase64(user.id, base64, audioContentType(), 'm4a');
          } catch (uploadErr) {
            throw new Error(`Upload: ${(uploadErr as Error).message}`);
          }
          let res: ProcessMemoryResponse;
          try {
            res = await invokeFunction<ProcessMemoryResponse>('process-memory', {
              source: 'voice' as MemorySource,
              audio_path: path,
            });
          } catch (fnErr) {
            throw new Error(`AI: ${(fnErr as Error).message}`);
          }
          return res.memory;
        } catch (e) {
          throw new Error(`Voice: ${(e as Error).message}`);
        }
      }

      // photo
      const { readAsStringAsync: readImg } = await import('expo-file-system/legacy');
      const imgBase64 = await readImg(input.fileUri, { encoding: 'base64' as never });
      const path = await uploadBase64(user.id, imgBase64, 'image/jpeg', 'jpg');
      const res = await invokeFunction<ProcessMemoryResponse>('process-memory', {
        source: 'photo' as MemorySource,
        text: input.text.trim() || '(photo memory)',
        media_path: path,
      });
      return res.memory;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.memories });
      qc.invalidateQueries({ queryKey: qk.discover });
    },
  });
}

export function useSendChat() {
  return useMutation({
    mutationFn: async (question: string) =>
      invokeFunction<ChatResponse>('chat', { question }),
  });
}

export function useDailySummary() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () =>
      invokeFunction<DailySummaryResponse>('daily-summary', {}),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: qk.summaries });
      qc.invalidateQueries({ queryKey: qk.memories });
    },
  });
}

export function useDeleteMemory() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from('memories').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: qk.memories }),
  });
}
