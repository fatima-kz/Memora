import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useChatHistory } from '@/api/queries';
import { useSendChat } from '@/api/mutations';
import { useChatStore } from '@/store/chatStore';
import { theme } from '@/theme/colors';
import { ChatBubble } from '@/components/ChatBubble';

const SUGGESTIONS = [
  'What have I said about my internship?',
  'Which companies do I want to apply to?',
  'What tasks have I given myself?',
  'Summarize everything I recorded today.',
];

function newId() {
  return `local-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

export function ChatScreen() {
  const { data: history } = useChatHistory();
  const send = useSendChat();
  const { messages, setMessages, hydrated, addUserMessage, append } = useChatStore();
  const [input, setInput] = useState('');
  const scrollRef = useRef<ScrollView>(null);

  useEffect(() => {
    if (history && !hydrated) setMessages(history);
  }, [history, hydrated, setMessages]);

  useEffect(() => {
    scrollRef.current?.scrollToEnd({ animated: true });
  }, [messages.length, send.isPending]);

  const onSend = async (question?: string) => {
    const q = (question ?? input).trim();
    if (!q || send.isPending) return;
    setInput('');
    addUserMessage(q);
    try {
      const res = await send.mutateAsync(q);
      append({
        id: newId(),
        role: 'assistant',
        content: res.answer,
        sources: res.sources,
        created_at: new Date().toISOString(),
      });
    } catch (e) {
      append({
        id: newId(),
        role: 'assistant',
        content: `Sorry, that didn't work: ${(e as Error).message}`,
        created_at: new Date().toISOString(),
      });
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <Ionicons name="chatbubble-ellipses" size={20} color={theme.primary} />
        <Text style={styles.headerTitle}>Ask Memora</Text>
      </View>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView
          ref={scrollRef}
          contentContainerStyle={styles.list}
          keyboardShouldPersistTaps="handled"
        >
          {messages.length === 0 ? (
            <View style={styles.empty}>
              <Text style={styles.emptyTitle}>Ask about your life</Text>
              <Text style={styles.emptySub}>
                Memora searches your own memories to answer. Try one:
              </Text>
              {SUGGESTIONS.map((s) => (
                <TouchableOpacity key={s} style={styles.suggestion} onPress={() => onSend(s)}>
                  <Text style={styles.suggestionText}>{s}</Text>
                  <Ionicons name="arrow-forward" size={14} color={theme.primary} />
                </TouchableOpacity>
              ))}
            </View>
          ) : (
            messages.map((m) => <ChatBubble key={m.id} message={m} />)
          )}
          {send.isPending && (
            <View style={styles.typing}>
              <ActivityIndicator size="small" color={theme.primary} />
              <Text style={styles.typingText}>Searching your memories…</Text>
            </View>
          )}
        </ScrollView>

        <View style={styles.inputBar}>
          <TextInput
            value={input}
            onChangeText={setInput}
            placeholder="Ask about anything you've saved…"
            placeholderTextColor={theme.textFaint}
            style={styles.input}
            multiline
            maxLength={500}
            onSubmitEditing={() => onSend()}
          />
          <TouchableOpacity
            onPress={() => onSend()}
            disabled={!input.trim() || send.isPending}
            style={[styles.send, (!input.trim() || send.isPending) && styles.sendDisabled]}
          >
            <Ionicons name="arrow-up" size={20} color="#fff" />
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: theme.bg },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: theme.borderSoft,
  },
  headerTitle: { color: theme.text, fontSize: 18, fontWeight: '700' },
  list: { padding: 16, paddingBottom: 24 },
  empty: { paddingTop: 24 },
  emptyTitle: { color: theme.text, fontSize: 18, fontWeight: '700', textAlign: 'center' },
  emptySub: { color: theme.textMuted, fontSize: 14, textAlign: 'center', marginTop: 6, marginBottom: 16 },
  suggestion: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: theme.surface,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 14,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: theme.borderSoft,
  },
  suggestionText: { color: theme.text, fontSize: 14, flex: 1, marginRight: 8 },
  typing: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 8, paddingHorizontal: 4 },
  typingText: { color: theme.textMuted, fontSize: 13 },
  inputBar: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    padding: 12,
    backgroundColor: theme.bg,
    borderTopWidth: 1,
    borderTopColor: theme.borderSoft,
  },
  input: {
    flex: 1,
    backgroundColor: theme.surface,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 10,
    color: theme.text,
    fontSize: 15,
    maxHeight: 100,
    minHeight: 40,
    borderWidth: 1,
    borderColor: theme.borderSoft,
  },
  send: {
    width: 40,
    height: 40,
    borderRadius: 14,
    backgroundColor: theme.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendDisabled: { backgroundColor: theme.surface3 },
});
