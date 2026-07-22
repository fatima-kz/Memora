import { useMemo } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { useMemories } from '@/api/queries';
import { groupMemoriesByDay } from '@/lib/format';
import { theme } from '@/theme/colors';
import { MemoryCard } from '@/components/MemoryCard';
import { SectionHeader } from '@/components/SectionHeader';
import { EmptyState } from '@/components/EmptyState';

export function TimelineScreen() {
  const navigation = useNavigation();
  const { data: memories, isFetching, refetch } = useMemories();
  const groups = useMemo(() => groupMemoriesByDay(memories ?? []), [memories]);

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <View style={styles.header}>
        <Text style={styles.title}>Timeline</Text>
        <Text style={styles.count}>{memories?.length ?? 0} memories</Text>
      </View>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={isFetching} onRefresh={refetch} tintColor={theme.primary} />}
      >
        {groups.length === 0 ? (
          <EmptyState
            icon={<Ionicons name="book-outline" size={32} color={theme.textFaint} />}
            title="Your timeline is empty"
            subtitle="Add your first memory and it will show up here, grouped by day."
          />
        ) : (
          groups.map((g) => (
            <View key={g.label} style={styles.group}>
              <SectionHeader title={g.label} />
              {g.memories.map((m) => (
                <MemoryCard key={m.id} memory={m} onPress={() => navigation.navigate('MemoryDetail', { id: m.id })} />
              ))}
            </View>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: theme.bg },
  header: { paddingHorizontal: 20, paddingTop: 12, paddingBottom: 8 },
  title: { color: theme.text, fontSize: 24, fontWeight: '700' },
  count: { color: theme.textMuted, fontSize: 13, marginTop: 2 },
  content: { padding: 20, paddingTop: 4, paddingBottom: 40 },
  group: { marginBottom: 10 },
});
