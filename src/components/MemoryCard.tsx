import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { theme } from '@/theme/colors';
import { formatTime } from '@/lib/format';
import type { Memory } from '@/types';

function SourceIcon({ source }: { source: Memory['source'] }) {
  const map = {
    text: { name: 'pencil-outline', color: theme.accent },
    voice: { name: 'mic-outline', color: theme.voice },
    photo: { name: 'image-outline', color: theme.warning },
  } as const;
  const { name, color } = map[source];
  return (
    <View style={[styles.icon, { backgroundColor: color + '22' }]}>
      <Ionicons name={name} size={16} color={color} />
    </View>
  );
}

function ImportanceDots({ value }: { value: number }) {
  const filled = Math.round(value / 2);
  return (
    <View style={styles.dots}>
      {[0, 1, 2, 3, 4].map((i) => (
        <View
          key={i}
          style={[styles.dot, { backgroundColor: i < filled ? theme.primary : theme.border }]}
        />
      ))}
    </View>
  );
}

interface Props {
  memory: Memory;
  onPress?: () => void;
}

export function MemoryCard({ memory, onPress }: Props) {
  const topics = memory.metadata?.topics?.slice(0, 3) ?? [];
  return (
    <TouchableOpacity
      onPress={onPress}
      style={styles.card}
      activeOpacity={0.7}
      disabled={!onPress}
    >
      <View style={styles.row}>
        <SourceIcon source={memory.source} />
        <View style={styles.body}>
          <Text style={styles.text} numberOfLines={3}>
            {memory.summary || memory.text}
          </Text>
          <View style={styles.metaRow}>
            <Text style={styles.time}>{formatTime(memory.created_at)}</Text>
            {topics.map((t) => (
              <View key={t} style={styles.chip}>
                <Text style={styles.chipText}>{t}</Text>
              </View>
            ))}
          </View>
        </View>
        <ImportanceDots value={memory.importance} />
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: theme.surface,
    borderRadius: 14,
    padding: 14,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: theme.borderSoft,
  },
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  icon: {
    width: 34,
    height: 34,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  body: { flex: 1, gap: 8 },
  text: { color: theme.text, fontSize: 15, lineHeight: 21 },
  metaRow: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  time: { color: theme.textFaint, fontSize: 12 },
  chip: {
    backgroundColor: theme.primarySoft,
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  chipText: { color: theme.primary, fontSize: 11, fontWeight: '600' },
  dots: { flexDirection: 'row', gap: 3, paddingTop: 8 },
  dot: { width: 6, height: 6, borderRadius: 3 },
});
