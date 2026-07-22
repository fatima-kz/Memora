import { useEffect, useState } from 'react';
import { Alert, Image, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAudioPlayer } from 'expo-audio';import { Ionicons } from '@expo/vector-icons';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '@/navigation/RootNavigator';
import { useMemory, useRelatedMemories } from '@/api/queries';
import { useDeleteMemory } from '@/api/mutations';
import { getSignedUrl } from '@/lib/storage';
import { formatTime } from '@/lib/format';
import { theme } from '@/theme/colors';
import { SectionHeader } from '@/components/SectionHeader';
import type { MemoryMetadata } from '@/types';

type Props = NativeStackScreenProps<RootStackParamList, 'MemoryDetail'>;

export function MemoryDetailScreen({ route, navigation }: Props) {
  const { id } = route.params;
  const { data: memory } = useMemory(id);
  const { data: related } = useRelatedMemories(id);
  const del = useDeleteMemory();
  const [imgUrl, setImgUrl] = useState<string | null>(null);

  useEffect(() => {
    if (memory?.source === 'photo' && memory.media_path) {
      getSignedUrl(memory.media_path).then(setImgUrl).catch(() => {});
    }
  }, [memory]);

  const onDelete = () => {
    Alert.alert('Delete memory?', "This can't be undone.", [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await del.mutateAsync(id);
          navigation.goBack();
        },
      },
    ]);
  };

  useEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <TouchableOpacity onPress={onDelete} hitSlop={12} disabled={del.isPending}>
          <Ionicons name="trash-outline" size={22} color={theme.danger} />
        </TouchableOpacity>
      ),
    });
  }, [del.isPending]);

  if (!memory) {
    return <View style={{ flex: 1, backgroundColor: theme.bg }} />;
  }

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.time}>{formatTime(memory.created_at)}</Text>

        {imgUrl && <Image source={{ uri: imgUrl }} style={styles.image} resizeMode="cover" />}
        {memory.source === 'voice' && memory.media_path && <VoicePlayer path={memory.media_path} />}

        <Text style={styles.original}>{memory.text}</Text>

        {memory.summary && (
          <View style={styles.section}>
            <SectionHeader title="AI summary" />
            <Text style={styles.summary}>{memory.summary}</Text>
          </View>
        )}

        <MetaGrid metadata={memory.metadata} importance={memory.importance} />

        <View style={[styles.section, { marginTop: 8 }]}>
          <SectionHeader title="Related memories" />
          {!related || related.length === 0 ? (
            <Text style={styles.muted}>Nothing related yet. As you add more, similar memories appear here.</Text>
          ) : (
            related.map((r) => (
              <TouchableOpacity
                key={r.id}
                style={styles.relatedCard}
                onPress={() => navigation.push('MemoryDetail', { id: r.id })}
              >
                <Text style={styles.relatedText} numberOfLines={2}>
                  {r.summary || r.text}
                </Text>
                <Text style={styles.relatedScore}>{Math.round(r.similarity * 100)}% match</Text>
              </TouchableOpacity>
            ))
          )}
        </View>

        <TouchableOpacity style={styles.deleteBtn} onPress={onDelete} disabled={del.isPending}>
          <Ionicons name="trash-outline" size={18} color={theme.danger} />
          <Text style={styles.deleteText}>Delete memory</Text>
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

function VoicePlayer({ path }: { path: string }) {
  const [url, setUrl] = useState<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [loading, setLoading] = useState(true);
  const player = useAudioPlayer(url as never);

  useEffect(() => {
    getSignedUrl(path).then(setUrl).catch(() => setLoading(false));
  }, [path]);

  useEffect(() => {
    if (url) setLoading(false);
  }, [url]);

  useEffect(() => {
    return () => { player?.replace(null as never); };
  }, [player]);

  const toggle = async () => {
    if (!player) return;
    if (playing) {
      player.pause();
      setPlaying(false);
    } else {
      player.play();
      setPlaying(true);
    }
  };

  return (
    <TouchableOpacity style={styles.player} onPress={toggle} disabled={loading}>
      <Ionicons name={loading ? 'hourglass' : playing ? 'pause' : 'play'} size={20} color={theme.primary} />
      <Text style={styles.playerText}>{loading ? 'Loading audio…' : playing ? 'Pause' : 'Play voice note'}</Text>
    </TouchableOpacity>
  );
}

function ChipGroup({ label, items }: { label: string; items?: string[] }) {
  if (!items || items.length === 0) return null;
  return (
    <View style={styles.chipGroup}>
      <Text style={styles.chipLabel}>{label}</Text>
      <View style={styles.chips}>
        {items.map((it, i) => (
          <View key={`${it}-${i}`} style={styles.chip}>
            <Text style={styles.chipText}>{it}</Text>
          </View>
        ))}
      </View>
    </View>
  );
}

function MetaGrid({ metadata, importance }: { metadata?: MemoryMetadata | null; importance: number }) {
  const md = metadata ?? { people: [], topics: [], tasks: [], places: [] };
  const has = (md.people?.length ?? 0) + (md.topics?.length ?? 0) + (md.tasks?.length ?? 0) + (md.places?.length ?? 0) > 0;
  return (
    <View style={styles.section}>
      <SectionHeader title="Details" />
      <View style={styles.impRow}>
        <Text style={styles.chipLabel}>Importance</Text>
        <Text style={styles.impValue}>{importance}/10</Text>
      </View>
      {has ? (
        <>
          <ChipGroup label="People" items={md.people} />
          <ChipGroup label="Topics" items={md.topics} />
          <ChipGroup label="Tasks" items={md.tasks} />
          <ChipGroup label="Places" items={md.places} />
        </>
      ) : (
        <Text style={styles.muted}>No extra details extracted.</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: theme.bg },
  content: { padding: 20, paddingBottom: 48 },
  time: { color: theme.textFaint, fontSize: 13, marginBottom: 10 },
  image: { width: '100%', height: 240, borderRadius: 14, marginBottom: 14 },
  player: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: theme.surface,
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: theme.borderSoft,
  },
  playerText: { color: theme.primary, fontSize: 15, fontWeight: '600' },
  original: { color: theme.text, fontSize: 17, lineHeight: 24 },
  section: { marginTop: 22 },
  summary: { color: theme.textMuted, fontSize: 15, lineHeight: 21, backgroundColor: theme.surface, borderRadius: 12, padding: 14 },
  impRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  chipLabel: { color: theme.textFaint, fontSize: 12, fontWeight: '700', letterSpacing: 0.3, textTransform: 'uppercase' },
  impValue: { color: theme.primary, fontSize: 14, fontWeight: '700' },
  chipGroup: { marginBottom: 14 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  chip: { backgroundColor: theme.surface2, borderRadius: 8, paddingHorizontal: 10, paddingVertical: 5 },
  chipText: { color: theme.text, fontSize: 13 },
  muted: { color: theme.textFaint, fontSize: 14, lineHeight: 20 },
  relatedCard: {
    backgroundColor: theme.surface,
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: theme.borderSoft,
  },
  relatedText: { color: theme.text, fontSize: 14, lineHeight: 20 },
  relatedScore: { color: theme.primary, fontSize: 11, fontWeight: '700', marginTop: 6 },
  deleteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 24,
    paddingVertical: 14,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: 'rgba(255,92,92,0.3)',
  },
  deleteText: { color: theme.danger, fontSize: 14, fontWeight: '600' },
});
