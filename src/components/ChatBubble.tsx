import { StyleSheet, Text, View } from 'react-native';
import { theme } from '@/theme/colors';
import type { ChatMessage } from '@/types';

interface Props {
  message: ChatMessage;
}

export function ChatBubble({ message }: Props) {
  const isUser = message.role === 'user';
  return (
    <View style={[styles.row, isUser && styles.rowUser]}>
      <View style={[styles.bubble, isUser ? styles.user : styles.assistant]}>
        <Text style={[styles.text, isUser ? styles.userText : styles.assistantText]}>
          {message.content}
        </Text>
      </View>
      {message.sources && message.sources.length > 0 && (
        <View style={styles.sources}>
          <Text style={styles.sourcesLabel}>
            From {message.sources.length} memor{message.sources.length === 1 ? 'y' : 'ies'}
          </Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { alignItems: 'flex-start', marginVertical: 6, maxWidth: '100%' },
  rowUser: { alignSelf: 'flex-end', alignItems: 'flex-end' },
  bubble: { borderRadius: 16, paddingHorizontal: 14, paddingVertical: 10, maxWidth: '85%' },
  user: { backgroundColor: theme.primary, alignSelf: 'flex-end' },
  assistant: { backgroundColor: theme.surface2, alignSelf: 'flex-start' },
  text: { fontSize: 15, lineHeight: 21 },
  userText: { color: '#fff' },
  assistantText: { color: theme.text },
  sources: { marginTop: 4 },
  sourcesLabel: { color: theme.textFaint, fontSize: 11, fontWeight: '600' },
});
