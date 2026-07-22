import { useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { theme } from '@/theme/colors';
import { useSaveMemory } from '@/api/mutations';

interface Props {
  onSaved?: () => void;
  compact?: boolean;
}

export function QuickAdd({ onSaved }: Props) {
  const [text, setText] = useState('');
  const save = useSaveMemory();
  const saving = save.isPending;

  const submit = async () => {
    if (!text.trim() || saving) return;
    try {
      await save.mutateAsync({ kind: 'text', text });
      setText('');
      onSaved?.();
    } catch {
      // surfaced via save.error
    }
  };

  return (
    <View style={styles.wrap}>
      <View style={styles.row}>
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder="Remember something…"
          placeholderTextColor={theme.textFaint}
          style={styles.input}
          multiline
          maxLength={1000}
          onSubmitEditing={submit}
        />
        <TouchableOpacity
          onPress={submit}
          disabled={!text.trim() || saving}
          style={[styles.send, (!text.trim() || saving) && styles.sendDisabled]}
        >
          {saving ? (
            <ActivityIndicator color="#fff" size="small" />
          ) : (
            <Ionicons name="arrow-up" size={20} color="#fff" />
          )}
        </TouchableOpacity>
      </View>
      {save.isError && (
        <Text style={styles.error}>{(save.error as Error).message}</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: 6 },
  row: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    backgroundColor: theme.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: theme.borderSoft,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  input: {
    flex: 1,
    color: theme.text,
    fontSize: 15,
    maxHeight: 100,
    minHeight: 36,
    paddingVertical: 6,
  },
  send: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: theme.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendDisabled: { backgroundColor: theme.surface3 },
  error: { color: theme.danger, fontSize: 12, paddingHorizontal: 4 },
});
