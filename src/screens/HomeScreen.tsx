import { useMemo } from 'react';
import { Alert, RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { useAuthStore } from '@/store/authStore';
import { useMemories, useSummaries } from '@/api/queries';
import { useDailySummary } from '@/api/mutations';
import { dayLabel, greeting } from '@/lib/format';
import { theme } from '@/theme/colors';
import { QuickAdd } from '@/components/QuickAdd';
import { MemoryCard } from '@/components/MemoryCard';
import { SectionHeader } from '@/components/SectionHeader';
import { EmptyState } from '@/components/EmptyState';

export function HomeScreen() {
  const navigation = useNavigation();
  const user = useAuthStore((s) => s.user);
  const { data: memories, isFetching, refetch } = useMemories();
  const { data: summaries } = useSummaries();
  const daily = useDailySummary();

  const name = (user?.email ?? 'there').split('@')[0];
  const todays = useMemo(
    () => (memories ?? []).filter((m) => dayLabel(m.created_at) === 'Today'),
    [memories],
  );
  const latestSummary = summaries?.[0];

  const summarize = async () => {
    try {
      const res = await daily.mutateAsync();
      Alert.alert("Today's summary", res.summary);
    } catch (e) {
      Alert.alert('Could not summarize', (e as Error).message);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={isFetching} onRefresh={refetch} tintColor={theme.primary} />}
      >
        <Text style={styles.greeting}>{greeting()}, {name}</Text>
        <Text style={styles.date}>{new Date().toDateString()}</Text>

        <View style={{ marginTop: 20 }}>
          <QuickAdd onSaved={() => refetch()} />
        </View>

        <View style={styles.actions}>
          <TouchableOpacity style={styles.action} onPress={() => navigation.navigate('Chat')}>
            <Ionicons name="chatbubble-ellipses" size={20} color={theme.primary} />
            <Text style={styles.actionText}>Ask AI</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.action} onPress={summarize} disabled={daily.isPending}>
            <Ionicons name="sparkles" size={20} color={theme.warning} />
            <Text style={styles.actionText}>{daily.isPending ? 'Summarizing…' : 'Summarize today'}</Text>
          </TouchableOpacity>
        </View>

        <View style={{ marginTop: 18 }}>
          <SectionHeader title="Today" />
          {todays.length === 0 ? (
            <EmptyState
              icon={<Ionicons name="moon-outline" size={30} color={theme.textFaint} />}
              title="No memories yet today"
              subtitle="Add one above, or switch to the Add tab and hold the mic to talk."
            />
          ) : (
            todays.map((m) => (
              <MemoryCard key={m.id} memory={m} onPress={() => navigation.navigate('MemoryDetail', { id: m.id })} />
            ))
          )}
        </View>

        {latestSummary && (
          <View style={{ marginTop: 18 }}>
            <SectionHeader title="Last summary" />
            <View style={styles.summaryCard}>
              <Text style={styles.summaryMeta}>
                {latestSummary.period_start === latestSummary.period_end
                  ? latestSummary.period_start
                  : `${latestSummary.period_start} → ${latestSummary.period_end}`}
              </Text>
              <Text style={styles.summaryText}>{latestSummary.summary}</Text>
            </View>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: theme.bg },
  content: { padding: 20, paddingBottom: 40 },
  greeting: { color: theme.text, fontSize: 26, fontWeight: '700' },
  date: { color: theme.textMuted, fontSize: 14, marginTop: 2 },
  actions: { flexDirection: 'row', gap: 10, marginTop: 16 },
  action: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: theme.surface,
    borderRadius: 14,
    paddingVertical: 14,
    borderWidth: 1,
    borderColor: theme.borderSoft,
  },
  actionText: { color: theme.text, fontSize: 14, fontWeight: '600' },
  summaryCard: {
    backgroundColor: theme.surface,
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: theme.borderSoft,
  },
  summaryMeta: { color: theme.primary, fontSize: 12, fontWeight: '700', marginBottom: 6 },
  summaryText: { color: theme.text, fontSize: 14, lineHeight: 20 },
});
