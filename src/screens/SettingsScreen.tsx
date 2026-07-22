import { Alert, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useAuthStore } from '@/store/authStore';
import { useChatStore } from '@/store/chatStore';
import { useDiscover, useSummaries } from '@/api/queries';
import { theme } from '@/theme/colors';
import { SectionHeader } from '@/components/SectionHeader';
import { EmptyState } from '@/components/EmptyState';
import Constants from 'expo-constants';

export function SettingsScreen() {
  const user = useAuthStore((s) => s.user);
  const signOut = useAuthStore((s) => s.signOut);
  const clearChat = useChatStore((s) => s.clear);
  const { data: topics } = useDiscover();
  const { data: summaries } = useSummaries();

  const onSignOut = () => {
    Alert.alert('Sign out?', 'You will need to sign in again to see your memories.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign out',
        style: 'destructive',
        onPress: async () => {
          clearChat();
          await signOut();
        },
      },
    ]);
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>Settings</Text>

        <View style={styles.profile}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{(user?.email ?? '?')[0]?.toUpperCase()}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.email} numberOfLines={1}>{user?.email ?? 'Not signed in'}</Text>
            <Text style={styles.profileSub}>Your memories are private to you.</Text>
          </View>
        </View>

        <TouchableOpacity style={styles.signOutBtn} onPress={onSignOut}>
          <Ionicons name="log-out-outline" size={18} color={theme.danger} />
          <Text style={styles.signOutText}>Sign out</Text>
        </TouchableOpacity>

        <View style={{ marginTop: 24 }}>
          <SectionHeader title="Discover" />
          {!topics || topics.length === 0 ? (
            <EmptyState
              icon={<Ionicons name="pricetags-outline" size={28} color={theme.textFaint} />}
              title="No recurring topics yet"
              subtitle="As you save more memories, the topics you mention most will appear here."
            />
          ) : (
            <View style={styles.chips}>
              {topics.map((t) => (
                <View key={t.topic} style={styles.topic}>
                  <Text style={styles.topicText}>{t.topic}</Text>
                  <Text style={styles.topicCount}>×{t.topic_count}</Text>
                </View>
              ))}
            </View>
          )}
        </View>

        <View style={{ marginTop: 24 }}>
          <SectionHeader title="Summaries" />
          {!summaries || summaries.length === 0 ? (
            <Text style={styles.muted}>
              No summaries yet. Use “Summarize today” on the Home tab to generate one.
            </Text>
          ) : (
            summaries.map((s) => (
              <View key={s.id} style={styles.summaryCard}>
                <Text style={styles.summaryPeriod}>
                  {s.period_start === s.period_end ? s.period_start : `${s.period_start} → ${s.period_end}`}
                </Text>
                <Text style={styles.summaryText}>{s.summary}</Text>
              </View>
            ))
          )}
        </View>

        <Text style={styles.about}>Memora v{Constants.expoConfig?.version ?? '1.0.0'} · all data lives in your Supabase project.</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: theme.bg },
  content: { padding: 20, paddingBottom: 48 },
  title: { color: theme.text, fontSize: 24, fontWeight: '700' },
  profile: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: theme.surface,
    borderRadius: 14,
    padding: 14,
    marginTop: 16,
    borderWidth: 1,
    borderColor: theme.borderSoft,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: theme.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: '#fff', fontSize: 18, fontWeight: '700' },
  email: { color: theme.text, fontSize: 15, fontWeight: '600' },
  profileSub: { color: theme.textMuted, fontSize: 12, marginTop: 2 },
  signOutBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 12,
    paddingVertical: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255,92,92,0.3)',
  },
  signOutText: { color: theme.danger, fontSize: 14, fontWeight: '600' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  topic: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: theme.surface,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: theme.borderSoft,
  },
  topicText: { color: theme.text, fontSize: 13, fontWeight: '600' },
  topicCount: { color: theme.primary, fontSize: 12, fontWeight: '700' },
  muted: { color: theme.textFaint, fontSize: 14, lineHeight: 20 },
  summaryCard: {
    backgroundColor: theme.surface,
    borderRadius: 12,
    padding: 14,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: theme.borderSoft,
  },
  summaryPeriod: { color: theme.primary, fontSize: 12, fontWeight: '700', marginBottom: 6 },
  summaryText: { color: theme.text, fontSize: 14, lineHeight: 20 },
  about: { color: theme.textFaint, fontSize: 12, textAlign: 'center', marginTop: 28, lineHeight: 18 },
});
